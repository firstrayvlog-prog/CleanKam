package `in`.kamalahomes.app

import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.StateFlow

/** An error whose message can be shown to the user as is. */
class UserError(message: String) : Exception(message)

interface Backend {
    val demo: Boolean
    /** null until known, or when no office has been set up. */
    val office: StateFlow<Office?>
    val officeMissing: StateFlow<Boolean>
    val me: StateFlow<Me?>

    suspend fun signUp(name: String, phone: String, email: String, password: String)
    suspend fun saveProfile(name: String, phone: String)
    suspend fun signIn(email: String, password: String)
    suspend fun resetPassword(email: String)
    fun signOut()
    suspend fun deleteAccount(password: String)

    fun publicListings(): Flow<List<Listing>?>
    fun myListings(): Flow<List<Listing>?>
    fun allListings(): Flow<List<Listing>?>
    suspend fun photos(l: Listing): List<Pic>
    suspend fun contact(listingId: String): Contact?
    suspend fun person(uid: String): Me?

    /** Creates (blank id) or edits a listing. photos == null keeps the existing ones. */
    suspend fun submit(l: Listing, contact: Contact, photos: List<Pic>?)
    suspend fun withdraw(l: Listing)
    suspend fun review(l: Listing, status: String, verified: Boolean, note: String)

    fun myDeals(): Flow<List<Deal>?>
    fun allDeals(): Flow<List<Deal>?>
    fun deal(id: String): Flow<Deal?>
    fun messages(dealId: String): Flow<List<Message>>
    suspend fun openDeal(l: Listing, text: String, offer: Long): String
    suspend fun send(d: Deal, text: String, offer: Long? = null)
    suspend fun moveDeal(d: Deal, status: String, finalPrice: Long = 0, commission: Long = 0)
    suspend fun setCommissionPaid(d: Deal, paid: Boolean)

    suspend fun saveOffice(o: Office)
}

fun Deal.roleOf(me: Me) = when { buyerUid == me.uid -> "buyer"; sellerUid == me.uid -> "seller"; else -> "office" }
