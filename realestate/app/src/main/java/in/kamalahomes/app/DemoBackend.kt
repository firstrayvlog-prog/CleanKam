package `in`.kamalahomes.app

import kotlinx.coroutines.flow.*

/** Sample data held in memory, so the whole app can be tried before the online database exists. */
class DemoBackend : Backend {
    override val demo = true
    private val now get() = System.currentTimeMillis()
    private val day = 86_400_000L

    val people = listOf(
        Me("buyer", "Demo Buyer", "9000000001", "buyer@example.com"),
        Me("seller", "Demo Seller", "9000000002", "seller@example.com"),
        Me("office", "Demo Office", "9000000003", "office@example.com", true),
    )
    override val office = MutableStateFlow<Office?>(Office("office", "Kamala Homes", "9000000003", "9000000003", "Office in the printing shop, Kamalanagar", 2.0))
    override val officeMissing = MutableStateFlow(false)
    override val me = MutableStateFlow<Me?>(people[0])

    private fun l(id: String, t: String, type: String, price: Long, area: Double, unit: String, loc: String, doc: Int, d: String, status: String = "live", ver: Boolean = true, age: Int = 1) =
        Listing(id, "seller", t, type, price, area, unit, loc, d, DOC_TYPES[doc], true, type != "Farm", type != "Farm", status, ver, 2.0, createdAt = now - age * day, updatedAt = now - age * day)

    private val listings = MutableStateFlow(listOf(
        l("d1", "Sample: roadside plot near the market", "Land", 4_500_000, 2400.0, "sq ft", "Kamalanagar", 0, "Level plot facing the main road. Suitable for a shop with a house above."),
        l("d2", "Sample: 3-room RCC house with garden", "House", 6_800_000, 3200.0, "sq ft", "Kamalanagar", 2, "Three rooms, kitchen, two bathrooms and a rainwater tank. Small garden at the back.", age = 3),
        l("d3", "Sample: orange garden with stream", "Farm", 3_000_000, 4.0, "bigha", "Near Kamalanagar", 3, "Bearing orange trees and a stream that runs most of the year.", ver = false, age = 6),
        l("d4", "Sample: corner shop on two floors", "Shop", 5_200_000, 600.0, "sq ft", "Kamalanagar", 0, "Corner shop with a store room above.", "sold", age = 20),
        l("d5", "Sample: house site above the school", "Land", 3_300_000, 1800.0, "sq ft", "Kamalanagar", 2, "Gentle slope with a good view.", "pending", false, 0),
    ))
    private val photoMap = mutableMapOf<String, List<Pic>>()
    private val contacts = mutableMapOf<String, Contact>().apply { listings.value.forEach { put(it.id, Contact("Demo Seller", "9000000002", "", "")) } }
    private val deals = MutableStateFlow(listOf(
        Deal("d2_buyer", "d2", "Sample: 3-room RCC house with garden", 6_800_000, "buyer", "seller", "visit", 6_200_000, "Site visit fixed for Saturday, 10 am.", now - 3_600_000, "office", now - 2 * day, commissionPct = 2.0),
    ))
    private val msgs = MutableStateFlow(mapOf("d2_buyer" to listOf(
        Message("1", "buyer", "buyer", "Is the house still available?\nMy offer: ₹62 lakh", now - 2 * day),
        Message("2", "seller", "seller", "Yes. Please come and see it first.", now - day),
        Message("3", "office", "office", "Site visit fixed for Saturday, 10 am.", now - 3_600_000),
    )))
    private var n = 0
    private fun id() = "x${++n}"
    private fun user() = me.value ?: throw UserError("Please sign in first")

    fun actAs(uid: String) { me.value = people.first { it.uid == uid } }
    override suspend fun signUp(name: String, phone: String, email: String, password: String) { me.value = people[0] }
    override suspend fun saveProfile(name: String, phone: String) {}
    override suspend fun signIn(email: String, password: String) { me.value = people[0] }
    override suspend fun resetPassword(email: String) {}
    override fun signOut() { me.value = null }
    override suspend fun deleteAccount(password: String) { me.value = null }

    override fun publicListings() = listings.map { a -> a.filter { it.status in PUBLIC_STATUSES } }
    override fun myListings() = combine(listings, me) { a, m -> a.filter { it.ownerUid == m?.uid } }
    override fun allListings(): Flow<List<Listing>> = listings
    override suspend fun photos(l: Listing) = photoMap[l.id].orEmpty()
    override suspend fun contact(listingId: String) = contacts[listingId]
    override suspend fun person(uid: String) = people.find { it.uid == uid }

    override suspend fun submit(l: Listing, contact: Contact, photos: List<Pic>?) {
        val id = l.id.ifBlank { id() }
        val new = l.copy(id = id, ownerUid = user().uid, status = "pending", verified = false, note = "",
            commissionPct = office.value!!.commissionPct, updatedAt = now, createdAt = if (l.id.isBlank()) now else l.createdAt)
        photos?.let { photoMap[id] = it }
        contacts[id] = contact
        listings.update { a -> a.filter { it.id != id } + new }
    }
    private fun edit(id: String, f: (Listing) -> Listing) = listings.update { a -> a.map { if (it.id == id) f(it) else it } }
    override suspend fun withdraw(l: Listing) = edit(l.id) { it.copy(status = "withdrawn") }
    override suspend fun review(l: Listing, status: String, verified: Boolean, note: String) =
        edit(l.id) { it.copy(status = status, verified = verified, note = note) }

    override fun myDeals() = combine(deals, me) { a, m -> a.filter { it.buyerUid == m?.uid || it.sellerUid == m?.uid } }
    override fun allDeals(): Flow<List<Deal>> = deals
    override fun deal(id: String) = deals.map { a -> a.find { it.id == id } }
    override fun messages(dealId: String) = msgs.map { it[dealId].orEmpty() }
    override suspend fun openDeal(l: Listing, text: String, offer: Long): String {
        val id = "${l.id}_${user().uid}"
        val old = deals.value.find { it.id == id }
        val d = old ?: Deal(id, l.id, l.title, l.price, user().uid, l.ownerUid, createdAt = now, commissionPct = l.commissionPct)
        if (old == null) deals.update { it + d }
        send(d, text, offer.takeIf { it > 0 })
        return id
    }
    override suspend fun send(d: Deal, text: String, offer: Long?) {
        val u = user(); val role = d.roleOf(u)
        val t = if (role == "office") text else hidePhones(text)
        msgs.update { it + (d.id to it[d.id].orEmpty() + Message(id(), u.uid, role, t, now)) }
        deals.update { a -> a.map { if (it.id == d.id) it.copy(lastText = t.take(200), lastAt = now, lastBy = u.uid, offer = offer ?: it.offer) else it } }
    }
    override suspend fun moveDeal(d: Deal, status: String, finalPrice: Long, commission: Long) {
        deals.update { a -> a.map { if (it.id == d.id) it.copy(status = status, finalPrice = finalPrice, commission = commission) else it } }
        listingStatusFor(d.status, status)?.let { s -> edit(d.listingId) { it.copy(status = s) } }
    }
    override suspend fun setCommissionPaid(d: Deal, paid: Boolean) =
        deals.update { a -> a.map { if (it.id == d.id) it.copy(commissionPaid = paid) else it } }
    override suspend fun saveOffice(o: Office) { office.value = o.copy(ownerUid = "office") }
}

/** What happens to the property when the office moves a deal; null = nothing. */
fun listingStatusFor(from: String, to: String): String? = when {
    to == "closed" -> "sold"
    to == "agreed" -> "reserved"
    from == "agreed" -> "live"
    else -> null
}
