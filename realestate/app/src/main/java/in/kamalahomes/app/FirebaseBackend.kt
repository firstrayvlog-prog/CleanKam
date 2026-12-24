package `in`.kamalahomes.app

import com.google.firebase.FirebaseNetworkException
import com.google.firebase.FirebaseTooManyRequestsException
import com.google.firebase.auth.*
import com.google.firebase.firestore.*
import kotlinx.coroutines.*
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.tasks.await

@OptIn(ExperimentalCoroutinesApi::class)
class FirebaseBackend(private val auth: FirebaseAuth, private val db: FirebaseFirestore, scope: CoroutineScope) : Backend {
    override val demo = false
    private val now get() = System.currentTimeMillis()
    private val listings = db.collection("listings")
    private val deals = db.collection("deals")
    private val officeDoc = db.document("config/office")

    override val officeMissing = MutableStateFlow(false)
    override val office: StateFlow<Office?> = callbackFlow {
        val r = officeDoc.addSnapshotListener { s, _ ->
            if (s == null) return@addSnapshotListener
            // A cached "missing" may just mean offline; only the server can say there is no office.
            officeMissing.value = !s.exists() && !s.metadata.isFromCache
            trySend(if (s.exists()) s.toOffice() else null)
        }
        awaitClose { r.remove() }
    }.stateIn(scope, SharingStarted.Eagerly, null)

    private val authUser: Flow<FirebaseUser?> = callbackFlow {
        val l = FirebaseAuth.AuthStateListener { trySend(it.currentUser) }
        auth.addAuthStateListener(l)
        awaitClose { auth.removeAuthStateListener(l) }
    }

    override val me: StateFlow<Me?> = authUser.flatMapLatest { u ->
        if (u == null) flowOf(null)
        else combine(profile(u), office) { p, o -> p.copy(isOffice = o?.ownerUid == u.uid) }
    }.stateIn(scope, SharingStarted.Eagerly, null)

    private fun profile(u: FirebaseUser): Flow<Me> = callbackFlow {
        val r = db.document("users/${u.uid}").addSnapshotListener { s, _ ->
            trySend(Me(u.uid, s?.getString("name").orEmpty(), s?.getString("phone").orEmpty(), u.email.orEmpty()))
        }
        awaitClose { r.remove() }
    }

    private fun uid() = auth.currentUser?.uid ?: throw UserError("Please sign in first")

    /** Runs a write. Offline writes are queued by Firestore, so do not wait for ever. */
    private suspend fun write(task: () -> com.google.android.gms.tasks.Task<*>) {
        try {
            withTimeout(45_000) { task().await() }
        } catch (e: TimeoutCancellationException) {
            throw UserError("Internet is slow. This is saved on your phone and will be sent when you are back online.")
        } catch (e: FirebaseFirestoreException) {
            throw UserError(when (e.code) {
                FirebaseFirestoreException.Code.PERMISSION_DENIED -> "This is not allowed. The property or deal may have changed. Go back and open it again."
                FirebaseFirestoreException.Code.RESOURCE_EXHAUSTED -> "The app has reached today's free limit. Please call the office."
                else -> "Could not save. Check your internet and try again."
            })
        }
    }

    private suspend fun <T> authCall(f: suspend () -> T): T = try { f() } catch (e: FirebaseAuthException) {
        throw UserError(when (e) {
            is FirebaseAuthUserCollisionException -> "This email already has an account. Sign in instead."
            is FirebaseAuthWeakPasswordException -> "Choose a password with at least 6 characters."
            is FirebaseAuthInvalidUserException, is FirebaseAuthInvalidCredentialsException -> "Wrong email or password."
            else -> "Could not sign in. Please try again."
        })
    } catch (e: FirebaseNetworkException) { throw UserError("No internet connection.")
    } catch (e: FirebaseTooManyRequestsException) { throw UserError("Too many tries. Wait a few minutes.") }

    override suspend fun signUp(name: String, phone: String, email: String, password: String) {
        val u = authCall { auth.createUserWithEmailAndPassword(email.trim(), password).await().user!! }
        write { profileWrite(u, name, phone) }
    }
    private fun profileWrite(u: FirebaseUser, name: String, phone: String) =
        db.document("users/${u.uid}").set(mapOf("name" to name.trim(), "phone" to phone, "email" to u.email, "createdAt" to now))
    override suspend fun saveProfile(name: String, phone: String) {
        val u = auth.currentUser ?: throw UserError("Please sign in first")
        write { profileWrite(u, name, phone) }
    }
    override suspend fun signIn(email: String, password: String) { authCall { auth.signInWithEmailAndPassword(email.trim(), password).await() } }
    override suspend fun resetPassword(email: String) { authCall { auth.sendPasswordResetEmail(email.trim()).await() } }
    override fun signOut() = auth.signOut()
    override suspend fun deleteAccount(password: String) {
        val u = auth.currentUser ?: return
        authCall { u.reauthenticate(EmailAuthProvider.getCredential(u.email!!, password)).await() }
        val mine = listings.whereEqualTo("ownerUid", u.uid).get().await().documents
        if (mine.any { it.getString("status") == "reserved" }) throw UserError("You have a sale in progress. Ask the office to finish or cancel it first.")
        write {
            db.batch().apply {
                mine.filter { it.getString("status") in listOf("pending", "live", "rejected") }
                    .forEach { update(it.reference, "status", "withdrawn", "updatedAt", now) }
                delete(db.document("users/${u.uid}"))
            }.commit()
        }
        authCall { u.delete().await() }
    }

    private fun <T : Any> Query.live(map: (DocumentSnapshot) -> T): Flow<List<T>?> = callbackFlow {
        val r = addSnapshotListener { s, e ->
            if (s != null) trySend(s.documents.map(map)) else if (e != null) trySend(emptyList())
        }
        awaitClose { r.remove() }
    }

    override fun publicListings() = listings.whereIn("status", PUBLIC_STATUSES).limit(500).live { it.toListing() }
    override fun myListings() = listings.whereEqualTo("ownerUid", uid()).live { it.toListing() }
    override fun allListings() = listings.live { it.toListing() }

    override suspend fun photos(l: Listing): List<Pic> = if (l.photoCount == 0) emptyList() else
        listings.document(l.id).collection("photos").get().await().documents.sortedBy { it.id }
            .mapNotNull { it.getBlob("data")?.let { b -> Pic(b.toBytes()) } }

    override suspend fun contact(listingId: String): Contact? =
        listings.document(listingId).collection("private").document("contact").get().await().takeIf { it.exists() }?.let {
            Contact(it.getString("ownerName").orEmpty(), it.getString("ownerPhone").orEmpty(), it.getString("docNumber").orEmpty(), it.getString("directions").orEmpty())
        }

    override suspend fun person(uid: String): Me? = db.document("users/$uid").get().await().takeIf { it.exists() }?.let {
        Me(uid, it.getString("name").orEmpty(), it.getString("phone").orEmpty(), it.getString("email").orEmpty())
    }

    override suspend fun submit(l: Listing, contact: Contact, photos: List<Pic>?) {
        val pct = office.value?.commissionPct ?: throw UserError("The office is not set up yet.")
        val doc = if (l.id.isBlank()) listings.document() else listings.document(l.id)
        val new = l.copy(ownerUid = uid(), title = hidePhones(l.title), description = hidePhones(l.description),
            status = "pending", verified = false, note = "", commissionPct = pct, updatedAt = now,
            createdAt = if (l.id.isBlank()) now else l.createdAt, photoCount = photos?.size ?: l.photoCount)
        write {
            db.batch().apply {
                set(doc, new.toMap())
                set(doc.collection("private").document("contact"), mapOf("ownerName" to contact.ownerName,
                    "ownerPhone" to contact.ownerPhone, "docNumber" to contact.docNumber, "directions" to contact.directions))
                if (photos != null) {
                    photos.forEachIndexed { i, p -> set(doc.collection("photos").document("$i"), mapOf("data" to Blob.fromBytes(p.bytes))) }
                    for (i in photos.size until l.photoCount) delete(doc.collection("photos").document("$i"))
                }
            }.commit()
        }
    }
    override suspend fun withdraw(l: Listing) = write { listings.document(l.id).update("status", "withdrawn", "updatedAt", now) }
    override suspend fun review(l: Listing, status: String, verified: Boolean, note: String) =
        write { listings.document(l.id).update("status", status, "verified", verified, "note", note, "updatedAt", now) }

    override fun myDeals(): Flow<List<Deal>?> = uid().let { u ->
        combine(deals.whereEqualTo("buyerUid", u).live { it.toDeal() }, deals.whereEqualTo("sellerUid", u).live { it.toDeal() }) { a, b ->
            if (a == null || b == null) null else (a + b).distinctBy { it.id }
        }
    }
    override fun allDeals() = deals.live { it.toDeal() }
    override fun deal(id: String): Flow<Deal?> = callbackFlow {
        val r = deals.document(id).addSnapshotListener { s, _ -> trySend(s?.takeIf { it.exists() }?.toDeal()) }
        awaitClose { r.remove() }
    }
    override fun messages(dealId: String): Flow<List<Message>> =
        deals.document(dealId).collection("messages").orderBy("at").limitToLast(300).live {
            Message(it.id, it.getString("fromUid").orEmpty(), it.getString("role").orEmpty(), it.getString("text").orEmpty(), it.getLong("at") ?: 0)
        }.map { it.orEmpty() }

    override suspend fun openDeal(l: Listing, text: String, offer: Long): String {
        val u = uid(); val id = "${l.id}_$u"; val t = hidePhones(text)
        val old = deals.whereEqualTo("buyerUid", u).get().await().documents.find { it.id == id }?.toDeal()
        if (old != null) {
            if (old.isOver) throw UserError("Your earlier enquiry on this property is finished. Please call the office to open it again.")
            send(old, t, offer.takeIf { it > 0 }); return id
        }
        write {
            db.batch().apply {
                set(deals.document(id), mapOf("listingId" to l.id, "listingTitle" to l.title, "askPrice" to l.price,
                    "buyerUid" to u, "sellerUid" to l.ownerUid, "status" to "open", "offer" to offer, "lastText" to t.take(200),
                    "lastAt" to now, "lastBy" to u, "createdAt" to now, "finalPrice" to 0L, "commission" to 0L,
                    "commissionPaid" to false, "commissionPct" to l.commissionPct))
                set(deals.document(id).collection("messages").document(), mapOf("fromUid" to u, "role" to "buyer", "text" to t, "at" to now))
            }.commit()
        }
        return id
    }
    override suspend fun send(d: Deal, text: String, offer: Long?) {
        val u = uid(); val role = d.roleOf(Me(u, "", "", ""))
        val t = (if (role == "office") text else hidePhones(text)).take(1000)
        write {
            db.batch().apply {
                set(deals.document(d.id).collection("messages").document(), mapOf("fromUid" to u, "role" to role, "text" to t, "at" to now))
                val m = mutableMapOf<String, Any>("lastText" to t.take(200), "lastAt" to now, "lastBy" to u)
                if (offer != null) m["offer"] = offer
                update(deals.document(d.id), m)
            }.commit()
        }
    }
    override suspend fun moveDeal(d: Deal, status: String, finalPrice: Long, commission: Long) = write {
        db.batch().apply {
            update(deals.document(d.id), mapOf("status" to status, "finalPrice" to finalPrice, "commission" to commission))
            listingStatusFor(d.status, status)?.let { update(listings.document(d.listingId), "status", it, "updatedAt", now) }
        }.commit()
    }
    override suspend fun setCommissionPaid(d: Deal, paid: Boolean) = write { deals.document(d.id).update("commissionPaid", paid) }

    override suspend fun saveOffice(o: Office) = write {
        officeDoc.set(mapOf("ownerUid" to (office.value?.ownerUid ?: uid()), "name" to o.name, "phone" to o.phone,
            "whatsapp" to o.whatsapp, "address" to o.address, "commissionPct" to o.commissionPct))
    }
}

private fun DocumentSnapshot.toOffice() = Office(getString("ownerUid").orEmpty(), getString("name").orEmpty(), getString("phone").orEmpty(),
    getString("whatsapp").orEmpty(), getString("address").orEmpty(), getDouble("commissionPct") ?: 0.0)

private fun DocumentSnapshot.toListing() = Listing(id, getString("ownerUid").orEmpty(), getString("title").orEmpty(), getString("type") ?: "Land",
    getLong("price") ?: 0, getDouble("area") ?: 0.0, getString("areaUnit") ?: "sq ft", getString("locality").orEmpty(),
    getString("description").orEmpty(), getString("docType").orEmpty(), getBoolean("road") == true, getBoolean("water") == true,
    getBoolean("power") == true, getString("status") ?: "pending", getBoolean("verified") == true, getDouble("commissionPct") ?: 0.0,
    getBlob("thumb")?.let { Pic(it.toBytes()) }, (getLong("photoCount") ?: 0).toInt(), getLong("createdAt") ?: 0, getLong("updatedAt") ?: 0,
    getString("note").orEmpty())

private fun Listing.toMap() = mapOf("ownerUid" to ownerUid, "title" to title, "type" to type, "price" to price, "area" to area,
    "areaUnit" to areaUnit, "locality" to locality, "description" to description, "docType" to docType, "road" to road, "water" to water,
    "power" to power, "status" to status, "verified" to verified, "commissionPct" to commissionPct,
    "thumb" to thumb?.let { Blob.fromBytes(it.bytes) }, "photoCount" to photoCount, "createdAt" to createdAt, "updatedAt" to updatedAt, "note" to note)

private fun DocumentSnapshot.toDeal() = Deal(id, getString("listingId").orEmpty(), getString("listingTitle").orEmpty(), getLong("askPrice") ?: 0,
    getString("buyerUid").orEmpty(), getString("sellerUid").orEmpty(), getString("status") ?: "open", getLong("offer") ?: 0,
    getString("lastText").orEmpty(), getLong("lastAt") ?: 0, getString("lastBy").orEmpty(), getLong("createdAt") ?: 0,
    getLong("finalPrice") ?: 0, getLong("commission") ?: 0, getBoolean("commissionPaid") == true, getDouble("commissionPct") ?: 0.0)
