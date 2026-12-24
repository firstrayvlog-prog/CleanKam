package `in`.kamalahomes.app

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.*
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.input.*
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

@Composable
fun EditScreen(s: AppState, me: Me?, l: Listing) {
    val isNew = l.id.isBlank()
    if (me == null) { Empty("Sell your property", "Sign in so the office knows whose property it is. Buyers never see your phone number.", "Sign in") { s.tab(Screen.Account) }; return }
    if (me.name.isBlank() || me.phone.isBlank()) { ProfileForm(s, me); return }
    val office by s.api.office.collectAsState()
    if (office == null) { Empty("Not open yet", "The office has not been set up. Please try again later."); return }
    val pct = office!!.commissionPct
    val ctx = LocalContext.current

    var title by rememberSaveable { mutableStateOf(l.title) }
    var type by rememberSaveable { mutableStateOf(l.type) }
    var price by rememberSaveable { mutableStateOf(if (l.price > 0) (l.price / 1e5).toBigDecimal().stripTrailingZeros().toPlainString() else "") }
    var area by rememberSaveable { mutableStateOf(if (l.area > 0) l.area.toBigDecimal().stripTrailingZeros().toPlainString() else "") }
    var unit by rememberSaveable { mutableStateOf(l.areaUnit) }
    var place by rememberSaveable { mutableStateOf(l.locality) }
    var about by rememberSaveable { mutableStateOf(l.description) }
    var doc by rememberSaveable { mutableStateOf(l.docType.ifBlank { DOC_TYPES[0] }) }
    var road by rememberSaveable { mutableStateOf(l.road) }
    var water by rememberSaveable { mutableStateOf(l.water) }
    var power by rememberSaveable { mutableStateOf(l.power) }
    var docNo by rememberSaveable { mutableStateOf("") }
    var way by rememberSaveable { mutableStateOf("") }
    var agree by rememberSaveable { mutableStateOf(false) }
    var tried by rememberSaveable { mutableStateOf(false) }
    var photos by remember { mutableStateOf<List<Pic>>(emptyList()) }
    var photosChanged by remember { mutableStateOf(isNew) }
    var ready by remember { mutableStateOf(isNew) }

    LaunchedEffect(l.id) {
        if (!isNew && !ready) runCatching {
            photos = s.api.photos(l)
            s.api.contact(l.id)?.let { docNo = it.docNumber; way = it.directions }
        }.onSuccess { ready = true }.onFailure { s.say("Could not load this property. Check your internet, go back and try again.") }
    }
    val pick = rememberLauncherForActivityResult(ActivityResultContracts.PickMultipleVisualMedia(5)) { uris ->
        if (uris.isNotEmpty()) s.act {
            val got = withContext(Dispatchers.Default) { uris.mapNotNull { Images.load(ctx, it) } }
            if (got.size < uris.size) s.say("Some photos could not be opened.")
            photos = (photos + got).take(5); photosChanged = true
        }
    }
    val rupees = lakhToRupees(price)
    val size = area.toDoubleOrNull()?.takeIf { it > 0 && it.isFinite() }
    val ok = title.isNotBlank() && rupees != null && size != null && place.isNotBlank() && agree

    Column(Modifier.fillMaxSize()) {
        if (!isNew) TopBack(s, "Edit property")
        Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            if (isNew) Heading("Sell your property")
            Text("The office checks every property before buyers can see it.", color = MaterialTheme.colorScheme.onSurfaceVariant)
            Text("Photos (${photos.size} of 5)", style = MaterialTheme.typography.titleMedium)
            Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                photos.forEachIndexed { i, p ->
                    Box {
                        Picture(p, type, Modifier.size(110.dp).clip(RoundedCornerShape(10.dp)), "Photo ${i + 1}")
                        FilledIconButton({ photos = photos - p; photosChanged = true }, Modifier.align(Alignment.TopEnd).size(36.dp)) { Icon(Icons.Default.Close, "Remove photo ${i + 1}") }
                    }
                }
                if (photos.size < 5) OutlinedButton({ pick.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) },
                    Modifier.size(110.dp), enabled = ready, shape = RoundedCornerShape(10.dp)) { Icon(Icons.Default.Add, null); Text("Add") }
            }
            Choice("Type", TYPES, type, { type = it })
            Field("Title", title, { title = it.take(100) }, tried && title.isBlank(), "Example: Plot near the market")
            Field("Price in lakh", price, { price = it }, tried && rupees == null, if (rupees != null) "₹${indian(rupees)}" else "Example: 45.5", KeyboardType.Decimal)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Field("Size", area, { area = it }, tried && size == null, null, KeyboardType.Decimal, Modifier.weight(1f))
                Choice("Unit", AREA_UNITS, unit, { unit = it }, Modifier.weight(1f))
            }
            Field("Place", place, { place = it.take(80) }, tried && place.isBlank(), "Village or part of Kamalanagar")
            Choice("Land paper you have", DOC_TYPES, doc, { doc = it })
            Tick("Road reaches it", road) { road = it }
            Tick("Water", water) { water = it }
            Tick("Electricity", power) { power = it }
            OutlinedTextField(about, { about = it.take(2000) }, Modifier.fillMaxWidth(), label = { Text("Description (optional)") }, minLines = 3)

            Card(colors = CardDefaults.cardColors(MaterialTheme.colorScheme.surfaceContainer)) {
                Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("Only the office sees this", style = MaterialTheme.typography.titleMedium)
                    Text("${me.name}, ${me.phone}")
                    Field("Land paper number (optional)", docNo, { docNo = it.take(100) })
                    Field("How to reach it (optional)", way, { way = it.take(500) })
                }
            }
            Card(colors = CardDefaults.cardColors(MaterialTheme.colorScheme.secondaryContainer)) {
                Column(Modifier.padding(14.dp)) {
                    Text("Commission: ${num(pct)}% of the final price" + (rupees?.let { ", about ₹${indian(commissionOn(it, pct))}" } ?: ""), style = MaterialTheme.typography.titleMedium)
                    Text("You pay only if the property is sold to a buyer who came through this app or the office.")
                    Tick("I own this property or have the owner's permission, and I agree to the terms", agree) { agree = it }
                    if (tried && !agree) Text("Tick this box to continue", color = MaterialTheme.colorScheme.error)
                    TextButton({ s.go(Screen.Terms) }) { Text("Read the terms") }
                }
            }
            if (tried && !ok) Text("Still needed: " + listOfNotNull("title".takeIf { title.isBlank() }, "price".takeIf { rupees == null }, "size".takeIf { size == null },
                "place".takeIf { place.isBlank() }, "agreement to the terms".takeIf { !agree }).joinToString(), color = MaterialTheme.colorScheme.error)
            Button({
                tried = true
                if (ok) s.act("Sent. The office will check it.") {
                    val thumb = photos.firstOrNull()?.let { p -> withContext(Dispatchers.Default) { Images.thumb(p) } }
                    s.api.submit(l.copy(title = title.trim(), type = type, price = rupees!!, area = size!!, areaUnit = unit, locality = place.trim(),
                        description = about.trim(), docType = doc, road = road, water = water, power = power, thumb = thumb),
                        Contact(me.name, me.phone, docNo.trim(), way.trim()), photos.takeIf { photosChanged })
                    if (isNew) { title = ""; price = ""; area = ""; place = ""; about = ""; docNo = ""; way = ""; agree = false; tried = false; photos = emptyList() }
                    s.tab(Screen.Account)
                }
            }, Modifier.fillMaxWidth().height(50.dp), enabled = !s.busy && ready) { Text("Send to office for approval") }
        }
    }
}

@Composable
fun Field(label: String, v: String, set: (String) -> Unit, bad: Boolean = false, hint: String? = null, kb: KeyboardType = KeyboardType.Text, modifier: Modifier = Modifier.fillMaxWidth(), secret: Boolean = false) =
    OutlinedTextField(v, set, modifier, label = { Text(label) }, singleLine = true, isError = bad, supportingText = hint?.let { { Text(it) } },
        keyboardOptions = KeyboardOptions(keyboardType = kb), visualTransformation = if (secret) PasswordVisualTransformation() else VisualTransformation.None)

@Composable
fun Tick(label: String, on: Boolean, set: (Boolean) -> Unit) =
    Row(Modifier.fillMaxWidth().clickable { set(!on) }, verticalAlignment = Alignment.CenterVertically) { Checkbox(on, set); Text(label) }

@Composable
private fun ProfileForm(s: AppState, me: Me) {
    // Reached only if the internet dropped halfway through creating the account.
    var name by rememberSaveable { mutableStateOf(me.name) }
    var phone by rememberSaveable { mutableStateOf(me.phone) }
    Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Heading("Finish your account")
        Field("Your name", name, { name = it.take(80) }); Field("Mobile number", phone, { phone = it }, kb = KeyboardType.Phone)
        Button({ s.act("Saved") { s.api.saveProfile(name, cleanPhone(phone) ?: throw UserError("Enter a 10-digit mobile number.")) } }, enabled = name.isNotBlank() && !s.busy) { Text("Save") }
    }
}

@Composable
fun AccountScreen(s: AppState, me: Me?) {
    if (me == null) { SignIn(s); return }
    if (me.name.isBlank() || me.phone.isBlank()) { ProfileForm(s, me); return }
    val mine by remember(me.uid) { s.api.myListings() }.collectAsState(null)
    val missing by s.api.officeMissing.collectAsState()
    val office by s.api.office.collectAsState()
    var deleting by rememberSaveable { mutableStateOf(false) }
    var setup by rememberSaveable { mutableStateOf(false) }
    Column(Modifier.verticalScroll(rememberScrollState()).padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Heading(me.name)
        Text("${me.phone}\n${me.email}", color = MaterialTheme.colorScheme.onSurfaceVariant)
        if (missing) Card(colors = CardDefaults.cardColors(MaterialTheme.colorScheme.secondaryContainer)) {
            Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Set up the office", style = MaterialTheme.typography.titleMedium)
                Text("This account will become the office and control all approvals and deals. It can be done only once.")
                if (setup) OfficeForm(s, Office(phone = me.phone, whatsapp = me.phone)) else Button({ setup = true }) { Text("Make this account the office") }
            }
        }
        Text("My properties", style = MaterialTheme.typography.titleLarge)
        val m = mine
        when {
            m == null -> Loading()
            m.isEmpty() -> Empty("Nothing listed", "Properties you put up for sale appear here.", "Sell a property") { s.tab(Screen.Sell) }
            else -> m.sortedByDescending { it.updatedAt }.forEach { MyListing(s, it) }
        }
        HorizontalDivider()
        office?.let { Text("${it.name}\n${it.address}".trim()) }
        CallOffice(s, "Hello, I need help with the Kamala Homes app.")
        TextButton({ s.go(Screen.Terms) }) { Text("Terms and commission") }
        OutlinedButton({ s.api.signOut() }) { Text("Sign out") }
        if (!me.isOffice) TextButton({ deleting = true }) { Text("Delete my account", color = MaterialTheme.colorScheme.error) }
    }
    if (deleting) {
        var pw by remember { mutableStateOf("") }
        FormDialog(s, { deleting = false }, "Delete your account?", "Delete account", pw.isNotEmpty(), { deleting = false; s.act("Account deleted") { s.api.deleteAccount(pw) } }) {
            Text("Your properties will be taken down and your sign-in removed. The office keeps records of past enquiries. This cannot be undone.")
            Field("Password", pw, { pw = it }, kb = KeyboardType.Password, secret = true)
        }
    }
}

@Composable
private fun MyListing(s: AppState, l: Listing) {
    var asking by rememberSaveable(l.id) { mutableStateOf(false) }
    Card(colors = CardDefaults.cardColors(MaterialTheme.colorScheme.surfaceContainerLow), border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant)) {
        Column(Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            StatusTag(l)
            Text(l.title, style = MaterialTheme.typography.titleMedium)
            Text(money(l.price), color = Orange)
            if (l.note.isNotBlank()) Text("Office says: ${l.note}")
            Row {
                if (l.status in listOf("pending", "live", "rejected", "withdrawn")) TextButton({ s.go(Screen.Edit(l)) }) { Text(if (l.status == "withdrawn") "Edit and list again" else "Edit") }
                if (l.status in listOf("pending", "live", "rejected")) TextButton({ asking = true }) { Text("Take down") }
            }
        }
    }
    if (asking) AlertDialog({ asking = false }, title = { Text("Take down this property?") }, text = { Text("Buyers will no longer see it. You can list it again later.") },
        confirmButton = { Button({ asking = false; s.act("Taken down") { s.api.withdraw(l) } }) { Text("Take down") } }, dismissButton = { TextButton({ asking = false }) { Text("Keep it") } })
}

@Composable
private fun SignIn(s: AppState) {
    var new by rememberSaveable { mutableStateOf(false) }
    var name by rememberSaveable { mutableStateOf("") }
    var phone by rememberSaveable { mutableStateOf("") }
    var email by rememberSaveable { mutableStateOf("") }
    var pw by remember { mutableStateOf("") }
    Column(Modifier.verticalScroll(rememberScrollState()).padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Heading(if (new) "Create an account" else "Sign in")
        Text("You need an account only to sell or to contact a seller.")
        if (new) {
            Field("Your name", name, { name = it.take(80) })
            Field("Mobile number", phone, { phone = it }, hint = "Only the office sees this", kb = KeyboardType.Phone)
        }
        Field("Email", email, { email = it }, kb = KeyboardType.Email)
        Field("Password", pw, { pw = it }, hint = if (new) "At least 6 characters" else null, kb = KeyboardType.Password, secret = true)
        Button({
            s.act {
                if (new) s.api.signUp(name, cleanPhone(phone) ?: throw UserError("Enter a 10-digit mobile number."), email, pw) else s.api.signIn(email, pw)
            }
        }, Modifier.fillMaxWidth().height(50.dp), enabled = !s.busy && email.isNotBlank() && pw.isNotEmpty() && (!new || name.isNotBlank())) { Text(if (new) "Create account" else "Sign in") }
        TextButton({ new = !new }) { Text(if (new) "I already have an account" else "Create a new account") }
        if (!new) TextButton({ s.act("If this email has an account, a reset link is on its way.") { s.api.resetPassword(email.ifBlank { throw UserError("Type your email first.") }) } }) { Text("Forgot password") }
        CallOffice(s, "Hello, I need help with the Kamala Homes app.")
    }
}

@Composable
fun TermsScreen(s: AppState) {
    val office by s.api.office.collectAsState()
    val pct = num(office?.commissionPct ?: 2.0)
    Column(Modifier.fillMaxSize()) {
        TopBack(s, "Terms and commission")
        Column(Modifier.verticalScroll(rememberScrollState()).padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            listOf(
                "What we do" to "Kamala Homes is a private service that introduces buyers and sellers. It is not part of the Chakma Autonomous District Council or any government office. It does not own or sell the properties shown.",
                "Commission" to "The seller pays the office $pct% of the final sale price. The rate shown when you listed the property is the rate that applies. It is due when the sale is completed. It is also due if you sell within 6 months to a buyer you met through this app or the office, even if you finish the sale privately. Listing is free, and nothing is due if there is no sale.",
                "Seller's promise" to "You own the property or have the owner's written permission. The details are true. You will tell buyers about any loan, dispute or other claim on the land.",
                "Papers" to "\"Papers seen\" means the office has looked at a copy of the land paper. It is not a legal guarantee of ownership. The buyer must check the record with the Land Revenue & Settlement office and confirm that they are allowed to hold land in the area.",
                "Payment" to "Do not pay before the papers are checked. Use a bank transfer and keep a written, signed agreement. The transfer must be registered with the District Council.",
                "Your information" to "Buyers and sellers do not see each other's phone number in the app. The office sees your name, phone number, email, properties and chats, and uses them only to arrange sales. You can delete your account from the Account page. The office keeps records of past enquiries.",
            ).forEach { (h, t) -> Text(h, style = MaterialTheme.typography.titleMedium); Text(t) }
        }
    }
}
