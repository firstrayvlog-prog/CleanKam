package `in`.kamalahomes.app

import kotlin.math.roundToLong

val TYPES = listOf("Land", "House", "Shop", "Building", "Farm")
val AREA_UNITS = listOf("sq ft", "bigha", "acre", "hectare")
val DOC_TYPES = listOf("Land Settlement Certificate (LSC)", "Periodic Patta", "House Site Pass", "Garden / Farm Pass", "Other paper", "No paper yet")
val PUBLIC_STATUSES = listOf("live", "reserved", "sold")

data class Office(
    val ownerUid: String = "", val name: String = "Kamala Homes", val phone: String = "",
    val whatsapp: String = "", val address: String = "", val commissionPct: Double = 2.0,
)

data class Me(val uid: String, val name: String, val phone: String, val email: String, val isOffice: Boolean = false)

data class Contact(val ownerName: String = "", val ownerPhone: String = "", val docNumber: String = "", val directions: String = "")

class Pic(val bytes: ByteArray)

data class Listing(
    val id: String = "", val ownerUid: String = "", val title: String = "", val type: String = "Land",
    val price: Long = 0, val area: Double = 0.0, val areaUnit: String = "sq ft", val locality: String = "",
    val description: String = "", val docType: String = "", val road: Boolean = false, val water: Boolean = false,
    val power: Boolean = false, val status: String = "pending", val verified: Boolean = false,
    val commissionPct: Double = 0.0, val thumb: Pic? = null, val photoCount: Int = 0,
    val createdAt: Long = 0, val updatedAt: Long = 0, val note: String = "",
)

data class Deal(
    val id: String = "", val listingId: String = "", val listingTitle: String = "", val askPrice: Long = 0,
    val buyerUid: String = "", val sellerUid: String = "", val status: String = "open", val offer: Long = 0,
    val lastText: String = "", val lastAt: Long = 0, val lastBy: String = "", val createdAt: Long = 0,
    val finalPrice: Long = 0, val commission: Long = 0, val commissionPaid: Boolean = false, val commissionPct: Double = 0.0,
) {
    val isOver get() = status == "closed" || status == "cancelled"
}

data class Message(val id: String, val fromUid: String, val role: String, val text: String, val at: Long)

val DEAL_STEPS = listOf("open" to "Enquiry", "visit" to "Site visit", "agreed" to "Price agreed", "closed" to "Sold")
fun dealLabel(s: String) = if (s == "cancelled") "Cancelled" else DEAL_STEPS.first { it.first == s }.second
fun listingLabel(s: String) = when (s) {
    "pending" -> "Waiting for approval"; "live" -> "For sale"; "reserved" -> "Price agreed"
    "sold" -> "Sold"; "rejected" -> "Needs changes"; else -> "Taken down"
}

/** 4550000 -> "₹45.5 lakh". Never rounds away more than the second decimal. */
fun money(v: Long): String {
    fun f(x: Double) = "%.2f".format(java.util.Locale.US, x).trimEnd('0').trimEnd('.')
    return when {
        v >= 10_000_000 -> "₹${f(v / 1e7)} crore"
        v >= 100_000 -> "₹${f(v / 1e5)} lakh"
        else -> "₹" + indian(v)
    }
}

/** Indian digit grouping: 4550000 -> 45,50,000 */
fun indian(v: Long): String {
    val s = v.toString()
    if (s.length <= 3) return s
    return s.dropLast(3).reversed().chunked(2).joinToString(",").reversed() + "," + s.takeLast(3)
}

fun num(v: Double): String = if (v % 1.0 == 0.0) indian(v.toLong()) else v.toString()
fun commissionOn(price: Long, pct: Double): Long = (price * pct / 100).roundToLong()

/** Lakh text typed by a user -> rupees. */
fun lakhToRupees(s: String): Long? =
    s.trim().toBigDecimalOrNull()?.multiply(java.math.BigDecimal(100_000))?.toLong()?.takeIf { it in 1..10_000_000_000 }

private val phoneLike = Regex("""\+?\d(?:[\s\-.]*\d){9,}""")

/** Hides phone numbers, including spaced-out ones, so contact stays with the office. */
fun hidePhones(s: String) = phoneLike.replace(s, "[number hidden]")

fun cleanPhone(s: String): String? =
    s.filter { it.isDigit() }.let { if (it.length > 10) it.removePrefix("91").removePrefix("0") else it }
        .takeIf { it.length == 10 && it[0] in '6'..'9' }

data class Filter(val text: String = "", val type: String? = null, val maxPrice: Long? = null, val sort: String = "Newest")

fun List<Listing>.apply(f: Filter): List<Listing> {
    val words = f.text.lowercase().split(' ').filter { it.isNotBlank() }
    val hits = filter { l ->
        val hay = "${l.title} ${l.locality} ${l.type} ${l.description}".lowercase()
        (f.type == null || l.type == f.type) && (f.maxPrice == null || l.price <= f.maxPrice) && words.all { it in hay }
    }
    val sorted = when (f.sort) {
        "Lowest price" -> hits.sortedBy { it.price }
        "Highest price" -> hits.sortedByDescending { it.price }
        else -> hits.sortedByDescending { it.createdAt }
    }
    return sorted.sortedBy { it.status == "sold" }
}
