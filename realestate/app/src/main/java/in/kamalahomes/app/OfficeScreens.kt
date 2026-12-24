package `in`.kamalahomes.app

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.*
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp

@Composable
@OptIn(ExperimentalMaterial3Api::class)
fun OfficeScreen(s: AppState, me: Me?) {
    if (me?.isOffice != true) { Empty("Office only", "Sign in with the office account."); return }
    val listings by remember { s.api.allListings() }.collectAsState(null)
    val deals by remember { s.api.allDeals() }.collectAsState(null)
    var tab by rememberSaveable { mutableIntStateOf(0) }
    val ls = listings; val ds = deals
    val waiting = ls?.filter { it.status == "pending" }.orEmpty()
    val active = ds?.filter { !it.isOver }.orEmpty()
    val sold = ds?.filter { it.status == "closed" }.orEmpty()
    Column(Modifier.fillMaxSize()) {
        Text("Office", Modifier.padding(16.dp, 16.dp, 16.dp, 4.dp), style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold, color = Green)
        Row(Modifier.padding(horizontal = 16.dp, vertical = 8.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Stat("Commission received", money(sold.filter { it.commissionPaid }.sumOf { it.commission }), Modifier.weight(1f))
            Stat("Still to collect", money(sold.filter { !it.commissionPaid }.sumOf { it.commission }), Modifier.weight(1f))
        }
        PrimaryScrollableTabRow(tab, edgePadding = 8.dp) {
            listOf("Approve (${waiting.size})", "Deals (${active.size})", "Finished", "All properties", "Settings").forEachIndexed { i, t -> Tab(tab == i, { tab = i }, text = { Text(t) }) }
        }
        LazyColumn(Modifier.weight(1f), contentPadding = PaddingValues(16.dp, 16.dp, 16.dp, 80.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            when {
                tab == 4 -> item { OfficeForm(s, s.api.office.value ?: Office()) }
                ls == null || ds == null -> item { Loading() }
                tab == 0 -> if (waiting.isEmpty()) item { Empty("Nothing to approve", "New properties from sellers appear here.") }
                    else items(waiting.sortedBy { it.updatedAt }, { it.id }) { ReviewCard(s, it) }
                tab == 1 -> if (active.isEmpty()) item { Empty("No active deals", "Enquiries from buyers appear here.") }
                    else items(active.sortedByDescending { it.lastAt }, { it.id }) { DealCard(it, me) { s.go(Screen.Chat(it.id)) } }
                tab == 2 -> { val over = ds.filter { it.isOver }.sortedByDescending { it.lastAt }
                    if (over.isEmpty()) item { Empty("No finished deals", "Sold and cancelled deals appear here.") } else items(over, { it.id }) { DealCard(it, me) { s.go(Screen.Chat(it.id)) } } }
                else -> if (ls.isEmpty()) item { Empty("No properties yet", "Properties sent by sellers appear here.") }
                    else items(ls.sortedByDescending { it.updatedAt }, { it.id }) { ReviewCard(s, it) }
            }
        }
    }
}

@Composable
private fun Stat(k: String, v: String, m: Modifier) = Column(m.background(MaterialTheme.colorScheme.primaryContainer, MaterialTheme.shapes.medium).padding(12.dp)) {
    Text(k, style = MaterialTheme.typography.labelMedium); Text(v, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
}

@Composable
private fun ReviewCard(s: AppState, l: Listing) {
    val contact by produceState<Contact?>(null, l.id, l.updatedAt) { value = runCatching { s.api.contact(l.id) }.getOrNull() }
    var seen by rememberSaveable(l.id, l.updatedAt) { mutableStateOf(l.verified) }
    var refusing by rememberSaveable(l.id) { mutableStateOf(false) }
    Card(colors = CardDefaults.cardColors(MaterialTheme.colorScheme.surfaceContainerLow), border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)) {
        Column(Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            StatusTag(l)
            Text(l.title, style = MaterialTheme.typography.titleMedium)
            Text("${money(l.price)} · ${num(l.area)} ${l.areaUnit} · ${l.locality}")
            Text("Paper: ${l.docType}" + (contact?.docNumber?.takeIf { it.isNotBlank() }?.let { " · No. $it" } ?: ""))
            Text("Commission agreed: ${num(l.commissionPct)}% (₹${indian(commissionOn(l.price, l.commissionPct))})", color = Orange)
            contact?.let { c -> Person(s, "Seller", c.ownerName, c.ownerPhone); if (c.directions.isNotBlank()) Text("Way: ${c.directions}") }
            TextButton({ s.go(Screen.Detail(l)) }) { Text("See photos and details") }
            if (l.status == "pending" || l.status == "live") Tick("I have seen the land paper", seen) { seen = it }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                if (l.status == "pending") Button({ s.act("Approved. Buyers can see it now.") { s.api.review(l, "live", seen, "") } }, enabled = !s.busy) { Text("Approve") }
                if (l.status == "live" && seen != l.verified) Button({ s.act("Saved") { s.api.review(l, "live", seen, "") } }, enabled = !s.busy) { Text("Save") }
                if (l.status == "pending" || l.status == "live") OutlinedButton({ refusing = true }) { Text("Send back") }
            }
        }
    }
    if (refusing) {
        var why by rememberSaveable { mutableStateOf("") }
        FormDialog(s, { refusing = false }, "Send back to seller", "Send back", why.isNotBlank(), { refusing = false; s.act("Sent back") { s.api.review(l, "rejected", false, why.trim()) } }) {
            Field("What must be changed?", why, { why = it.take(300) })
        }
    }
}

@Composable
private fun Person(s: AppState, role: String, name: String, phone: String) {
    val ctx = LocalContext.current
    Row(verticalAlignment = Alignment.CenterVertically) {
        Text("$role: $name\n$phone", Modifier.weight(1f))
        TextButton({ ctx.open(s, Intent(Intent.ACTION_DIAL, Uri.parse("tel:+91$phone"))) }) { Text("Call") }
        TextButton({ ctx.open(s, whatsapp(phone, "Hello from the Kamala Homes office.")) }) { Text("WhatsApp") }
    }
}

/** Office controls at the top of a deal chat. */
@Composable
fun OfficeDealBar(s: AppState, d: Deal) {
    val buyer by produceState<Me?>(null, d.id) { value = runCatching { s.api.person(d.buyerUid) }.getOrNull() }
    val seller by produceState<Me?>(null, d.id) { value = runCatching { s.api.person(d.sellerUid) }.getOrNull() }
    var closing by rememberSaveable { mutableStateOf(false) }
    var cancelling by rememberSaveable { mutableStateOf(false) }
    buyer?.let { Person(s, "Buyer", it.name, it.phone) }
    seller?.let { Person(s, "Seller", it.name, it.phone) }
    if (d.status == "closed") {
        Text("Sold for ${money(d.finalPrice)}. Commission ₹${indian(d.commission)}", fontWeight = FontWeight.Bold)
        Tick("Commission received", d.commissionPaid) { v -> s.act { s.api.setCommissionPaid(d, v) } }
        return
    }
    Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        DEAL_STEPS.take(3).forEach { (k, v) -> FilterChip(d.status == k, { if (d.status != k) s.act { s.api.moveDeal(d, k) } }, { Text(v) }) }
        FilterChip(false, { closing = true }, { Text("Sold") })
        FilterChip(d.status == "cancelled", { if (d.status != "cancelled") cancelling = true }, { Text("Cancelled") })
    }
    if (closing) AmountDialog(s, "Final sale price", "Price in lakh", d.offer.takeIf { it > 0 } ?: d.askPrice, { closing = false }) { v ->
        closing = false; s.act("Sold. Commission is ₹${indian(commissionOn(v, d.commissionPct))}.") { s.api.moveDeal(d, "closed", v, commissionOn(v, d.commissionPct)) }
    }
    if (cancelling) AlertDialog({ cancelling = false }, title = { Text("Cancel this deal?") }, text = { Text("The buyer and seller can no longer write here.") },
        confirmButton = { Button({ cancelling = false; s.act { s.api.moveDeal(d, "cancelled") } }) { Text("Cancel deal") } }, dismissButton = { TextButton({ cancelling = false }) { Text("Keep it open") } })
}

@Composable
fun OfficeForm(s: AppState, o: Office) {
    var name by rememberSaveable { mutableStateOf(o.name) }
    var phone by rememberSaveable { mutableStateOf(o.phone) }
    var wa by rememberSaveable { mutableStateOf(o.whatsapp) }
    var addr by rememberSaveable { mutableStateOf(o.address) }
    var pct by rememberSaveable { mutableStateOf(num(o.commissionPct)) }
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Field("Office name", name, { name = it.take(80) })
        Field("Office phone", phone, { phone = it }, hint = "Everyone can see this", kb = KeyboardType.Phone)
        Field("Office WhatsApp", wa, { wa = it }, kb = KeyboardType.Phone)
        Field("Office address", addr, { addr = it.take(300) })
        Field("Commission %", pct, { pct = it }, hint = "Applies to properties listed from now on", kb = KeyboardType.Decimal)
        Button({
            s.act("Office details saved") {
                val p = pct.toDoubleOrNull()?.takeIf { it in 0.0..10.0 } ?: throw UserError("Commission must be between 0 and 10.")
                val ph = cleanPhone(phone) ?: throw UserError("Enter a 10-digit office phone number.")
                val w = cleanPhone(wa) ?: throw UserError("Enter a 10-digit WhatsApp number.")
                s.api.saveOffice(Office(o.ownerUid, name.trim(), ph, w, addr.trim(), p))
            }
        }, enabled = !s.busy && name.isNotBlank()) { Text("Save office details") }
    }
}
