package `in`.kamalahomes.app

import android.content.Intent
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.*
import androidx.compose.foundation.pager.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Send
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.*
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp

private val PRICE_CAPS = listOf("Any price" to null, "Up to ₹10 lakh" to 1_000_000L, "Up to ₹30 lakh" to 3_000_000L,
    "Up to ₹50 lakh" to 5_000_000L, "Up to ₹70 lakh" to 7_000_000L, "Up to ₹1 crore" to 10_000_000L)

@Composable
fun BrowseScreen(s: AppState) {
    val all by remember { s.api.publicListings() }.collectAsState(null)
    var text by rememberSaveable { mutableStateOf("") }
    var type by rememberSaveable { mutableStateOf<String?>(null) }
    var cap by rememberSaveable { mutableStateOf("Any price") }
    var sort by rememberSaveable { mutableStateOf("Newest") }
    var savedOnly by rememberSaveable { mutableStateOf(false) }
    val shown = remember(all, text, type, cap, sort, savedOnly, s.saved) {
        all?.filter { !savedOnly || it.id in s.saved }?.apply(Filter(text, type, PRICE_CAPS.first { it.first == cap }.second, sort))
    }
    LazyColumn(contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Heading("Kamala Homes")
                OutlinedTextField(text, { text = it }, Modifier.fillMaxWidth(), singleLine = true, placeholder = { Text("Search by place or word") },
                    leadingIcon = { Icon(Icons.Default.Search, null) },
                    trailingIcon = { if (text.isNotEmpty()) IconButton({ text = "" }) { Icon(Icons.Default.Clear, "Clear search") } })
                Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    FilterChip(savedOnly, { savedOnly = !savedOnly }, { Text("Saved") }, leadingIcon = { Icon(Icons.Default.Favorite, null, Modifier.size(16.dp)) })
                    TYPES.forEach { t -> FilterChip(type == t, { type = if (type == t) null else t }, { Text(t) }) }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Choice("Price", PRICE_CAPS.map { it.first }, cap, { cap = it }, Modifier.weight(1f))
                    Choice("Order", listOf("Newest", "Lowest price", "Highest price"), sort, { sort = it }, Modifier.weight(1f))
                }
            }
        }
        when {
            shown == null -> item { Loading() }
            all!!.isEmpty() -> item { Empty("No properties yet", "Approved properties will appear here.", "Sell a property") { s.tab(Screen.Sell) } }
            shown.isEmpty() -> item { Empty("Nothing matches", "Try another place, type or price.", "Clear filters") { text = ""; type = null; cap = "Any price"; savedOnly = false } }
            else -> items(shown, { it.id }) { ListingCard(it, it.id in s.saved, { s.toggleSaved(it.id) }) { s.go(Screen.Detail(it)) } }
        }
    }
}

@Composable
fun ListingCard(l: Listing, saved: Boolean, onSave: (() -> Unit)?, onClick: () -> Unit) =
    Card(onClick, Modifier.fillMaxWidth(), colors = CardDefaults.cardColors(MaterialTheme.colorScheme.surfaceContainerLow), border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)) {
        Box {
            Picture(l.thumb, l.type, Modifier.fillMaxWidth().height(170.dp), null)
            Row(Modifier.padding(10.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                if (l.status != "live") StatusTag(l)
                if (l.verified) Tag("Papers seen", icon = Icons.Default.CheckCircle)
            }
        }
        Row(Modifier.padding(start = 14.dp, top = 8.dp, bottom = 12.dp, end = 4.dp)) {
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text(money(l.price), style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold, color = Orange)
                Text(l.title, style = MaterialTheme.typography.titleMedium, maxLines = 2, overflow = TextOverflow.Ellipsis)
                Text("${l.type} · ${num(l.area)} ${l.areaUnit} · ${l.locality}", color = MaterialTheme.colorScheme.onSurfaceVariant, style = MaterialTheme.typography.bodyMedium)
            }
            if (onSave != null) IconButton(onSave) { Icon(if (saved) Icons.Default.Favorite else Icons.Default.FavoriteBorder, if (saved) "Remove from saved" else "Save", tint = Orange) }
        }
    }

@Composable
fun DetailScreen(s: AppState, me: Me?, first: Listing) {
    // Follow live changes while the page is open.
    val l = (remember { s.api.publicListings() }.collectAsState(null).value?.find { it.id == first.id }) ?: first
    val photos by produceState(emptyList<Pic>(), l.id, l.updatedAt) { value = runCatching { s.api.photos(l) }.getOrDefault(emptyList()) }
    var asking by rememberSaveable { mutableStateOf(false) }
    val ctx = LocalContext.current
    val shown = photos.ifEmpty { listOf(l.thumb) }
    Column(Modifier.fillMaxSize()) {
        TopBack(s, l.title) {
            IconButton({
                val t = "${l.title}\n${money(l.price)} · ${num(l.area)} ${l.areaUnit} · ${l.locality}\nSee it on the Kamala Homes app." +
                    (s.api.office.value?.phone?.takeIf { it.isNotBlank() }?.let { "\nOffice: $it" } ?: "")
                ctx.open(s, Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, t), null))
            }) { Icon(Icons.Default.Share, "Share") }
            IconButton({ s.toggleSaved(l.id) }) { Icon(if (l.id in s.saved) Icons.Default.Favorite else Icons.Default.FavoriteBorder, "Save", tint = Orange) }
        }
        Column(Modifier.weight(1f).verticalScroll(rememberScrollState())) {
            val pager = rememberPagerState { shown.size }
            HorizontalPager(pager, Modifier.fillMaxWidth().height(260.dp).background(MaterialTheme.colorScheme.surfaceContainerHighest)) {
                Picture(shown[it], l.type, Modifier.fillMaxSize(), "Photo ${it + 1} of ${shown.size}", ContentScale.Fit)
            }
            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                if (shown.size > 1) Text("Photo ${pager.currentPage + 1} of ${shown.size}. Swipe for more.", style = MaterialTheme.typography.labelMedium)
                Text(money(l.price), style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Bold, color = Orange)
                Text(l.title, style = MaterialTheme.typography.titleLarge)
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) { StatusTag(l); if (l.verified) Tag("Papers seen", icon = Icons.Default.CheckCircle) }
                HorizontalDivider()
                Fact("Type", l.type); Fact("Place", l.locality)
                Fact("Size", "${num(l.area)} ${l.areaUnit}")
                if (l.area > 0) Fact("Rate", "₹${indian((l.price / l.area).toLong())} per ${l.areaUnit}")
                Fact("Land paper", l.docType)
                Fact("Has", listOfNotNull("road".takeIf { l.road }, "water".takeIf { l.water }, "electricity".takeIf { l.power }).joinToString().ifEmpty { "Not stated" })
                Fact("Listed", ago(l.createdAt))
                if (l.description.isNotBlank()) { HorizontalDivider(); Text(l.description) }
                Card(colors = CardDefaults.cardColors(MaterialTheme.colorScheme.surfaceContainer)) {
                    Text((if (l.verified) "The office has seen a copy of the land paper. This is not a legal guarantee. " else "The office has not seen the land paper yet. ") +
                        "Before you pay, check the land record at the Land Revenue & Settlement office, and register the transfer with the District Council.",
                        Modifier.padding(14.dp), style = MaterialTheme.typography.bodyMedium)
                }
                CallOffice(s, "I want to know about: ${l.title} (${money(l.price)})")
            }
        }
        if (l.status == "live" && l.ownerUid != me?.uid && me?.isOffice != true) Surface(tonalElevation = 3.dp) {
            Button({ if (me == null) { s.say("Sign in first, then open the property again."); s.tab(Screen.Account) } else asking = true },
                Modifier.fillMaxWidth().padding(16.dp).height(50.dp)) { Text("Ask or make an offer") }
        }
    }
    if (asking) AskDialog(s, l, { asking = false }) { t, offer ->
        asking = false
        s.act { val id = s.api.openDeal(l, t, offer); s.go(Screen.Chat(id)) }
    }
}

@Composable
fun Fact(k: String, v: String) = Row {
    Text(k, Modifier.width(110.dp), color = MaterialTheme.colorScheme.onSurfaceVariant); Text(v, Modifier.weight(1f), fontWeight = FontWeight.Medium)
}

@Composable
private fun AskDialog(s: AppState, l: Listing, close: () -> Unit, send: (String, Long) -> Unit) {
    var text by rememberSaveable { mutableStateOf("I am interested in this property. Is it still available?") }
    var offer by rememberSaveable { mutableStateOf("") }
    val rupees = lakhToRupees(offer)
    FormDialog(s, close, "Contact the seller", "Send", text.isNotBlank() && (offer.isBlank() || rupees != null),
        { send(if (rupees != null) "$text\nMy offer: ${money(rupees)}" else text, rupees ?: 0) }) {
        Text("Asking price ${money(l.price)}. The office joins this chat and arranges the visit. Phone numbers are hidden.")
        OutlinedTextField(text, { text = it.take(800) }, Modifier.fillMaxWidth(), label = { Text("Message") }, minLines = 2)
        Field("Your offer in lakh (optional)", offer, { offer = it }, offer.isNotBlank() && rupees == null, rupees?.let { "₹${indian(it)}" }, KeyboardType.Decimal)
    }
}

@Composable
fun EnquiriesScreen(s: AppState, me: Me?) {
    if (me == null) { Empty("Your enquiries", "Sign in to see your chats with buyers and sellers.", "Sign in") { s.tab(Screen.Account) }; return }
    val deals by remember(me.uid) { s.api.myDeals() }.collectAsState(null)
    LazyColumn(contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        item { Heading("Enquiries") }
        val d = deals
        when {
            d == null -> item { Loading() }
            d.isEmpty() -> item { Empty("No enquiries yet", "When you ask about a property, or a buyer asks about yours, the chat appears here.", "Browse properties") { s.tab(Screen.Browse) } }
            else -> items(d.sortedByDescending { it.lastAt }, { it.id }) { DealCard(it, me) { s.go(Screen.Chat(it.id)) } }
        }
    }
}

@Composable
fun DealCard(d: Deal, me: Me, onClick: () -> Unit) =
    Card(onClick, Modifier.fillMaxWidth(), colors = CardDefaults.cardColors(MaterialTheme.colorScheme.surfaceContainerLow), border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)) {
        Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                Tag(dealLabel(d.status))
                Text(when (d.roleOf(me)) { "buyer" -> "You are buying"; "seller" -> "You are selling"; else -> "" }, Modifier.weight(1f), style = MaterialTheme.typography.labelMedium)
                Text(ago(d.lastAt), style = MaterialTheme.typography.labelSmall)
            }
            Text(d.listingTitle, style = MaterialTheme.typography.titleMedium)
            Text("Asking ${money(d.askPrice)}" + if (d.offer > 0) " · Offer ${money(d.offer)}" else "", color = Orange, fontWeight = FontWeight.Medium)
            Text((if (d.lastBy == me.uid) "You: " else "") + d.lastText.replace('\n', ' '), maxLines = 1, overflow = TextOverflow.Ellipsis,
                fontWeight = if (d.lastBy != me.uid && !d.isOver) FontWeight.Bold else null)
        }
    }

@Composable
fun ChatScreen(s: AppState, me: Me?, id: String) {
    val deal by remember(id) { s.api.deal(id) }.collectAsState(null)
    val msgs by remember(id) { s.api.messages(id) }.collectAsState(emptyList())
    var text by rememberSaveable { mutableStateOf("") }
    var offering by rememberSaveable { mutableStateOf(false) }
    val list = rememberLazyListState()
    LaunchedEffect(msgs.size) { if (msgs.isNotEmpty()) list.scrollToItem(msgs.size - 1) }
    val d = deal
    if (d == null || me == null) { Column { TopBack(s, "Enquiry"); Loading() }; return }
    val role = d.roleOf(me)
    Column(Modifier.fillMaxSize()) {
        TopBack(s, d.listingTitle)
        Column(Modifier.fillMaxWidth().background(MaterialTheme.colorScheme.surfaceContainer).padding(horizontal = 16.dp, vertical = 10.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text("Asking ${money(d.askPrice)}" + if (d.offer > 0) " · Offer ${money(d.offer)}" else "", Modifier.weight(1f), fontWeight = FontWeight.Bold)
                Tag(dealLabel(d.status))
            }
            if (role == "office") OfficeDealBar(s, d) else if (!d.isOver) Text("The office is in this chat. Do not pay anyone before the office checks the papers.", style = MaterialTheme.typography.bodySmall)
        }
        LazyColumn(Modifier.weight(1f).fillMaxWidth(), list, contentPadding = PaddingValues(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            items(msgs, { it.id }) { Bubble(it, it.fromUid == me.uid) }
        }
        if (d.isOver && role != "office") Text("This enquiry is finished.", Modifier.padding(16.dp))
        else Row(Modifier.padding(8.dp), verticalAlignment = Alignment.CenterVertically) {
            if (role == "buyer") TextButton({ offering = true }) { Text("Offer") }
            OutlinedTextField(text, { text = it.take(1000) }, Modifier.weight(1f), placeholder = { Text("Write a message") }, maxLines = 4)
            IconButton({ val t = text.trim(); s.act { s.api.send(d, t); text = "" } }, enabled = text.isNotBlank() && !s.busy) { Icon(Icons.AutoMirrored.Filled.Send, "Send") }
        }
    }
    if (offering) AmountDialog(s, "Your offer", "Offer in lakh", null, { offering = false }) { v -> offering = false; s.act { s.api.send(d, "My offer: ${money(v)}", v) } }
}

@Composable
private fun Bubble(m: Message, mine: Boolean) = Column(Modifier.fillMaxWidth(), horizontalAlignment = if (mine) Alignment.End else Alignment.Start) {
    Column(Modifier.widthIn(max = 300.dp).clip(RoundedCornerShape(14.dp)).background(when {
        mine -> MaterialTheme.colorScheme.primaryContainer; m.role == "office" -> MaterialTheme.colorScheme.secondaryContainer; else -> MaterialTheme.colorScheme.surfaceContainerHighest
    }).padding(horizontal = 12.dp, vertical = 8.dp)) {
        Text("${if (mine) "You" else m.role.replaceFirstChar { it.uppercase() }} · ${ago(m.at)}", style = MaterialTheme.typography.labelSmall)
        Text(m.text)
    }
}

@Composable
fun AmountDialog(s: AppState, title: String, label: String, start: Long?, close: () -> Unit, ok: (Long) -> Unit) {
    var t by rememberSaveable { mutableStateOf(start?.takeIf { it > 0 }?.let { (it / 1e5).toBigDecimal().stripTrailingZeros().toPlainString() } ?: "") }
    val v = lakhToRupees(t)
    FormDialog(s, close, title, "OK", v != null, { ok(v!!) }) { Field(label, t, { t = it }, hint = v?.let { "₹${indian(it)}" }, kb = KeyboardType.Decimal) }
}
