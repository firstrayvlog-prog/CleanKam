package `in`.kamalahomes.app

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.*
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveableStateHolder
import androidx.compose.ui.*
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.*
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.launch

sealed interface Screen {
    data object Browse : Screen
    data object Enquiries : Screen
    data object Sell : Screen
    data object Account : Screen
    data object OfficeDesk : Screen
    data class Detail(val l: Listing) : Screen
    data class Edit(val l: Listing) : Screen
    data class Chat(val dealId: String) : Screen
    data object Terms : Screen
}

class AppState(val api: Backend, private val scope: CoroutineScope, ctx: Context) {
    val stack = mutableStateListOf<Screen>(Screen.Browse)
    val snack = SnackbarHostState()
    /** The form drawn over the current screen, set by FormDialog. */
    var form by mutableStateOf<(@Composable () -> Unit)?>(null)
    var busy by mutableStateOf(false)
        private set
    private val prefs = ctx.getSharedPreferences("saved", Context.MODE_PRIVATE)
    var saved by mutableStateOf(prefs.getStringSet("ids", emptySet())!!.toSet())
        private set

    fun toggleSaved(id: String) {
        saved = if (id in saved) saved - id else saved + id
        prefs.edit().putStringSet("ids", saved).apply()
    }
    fun go(s: Screen) { stack.add(s) }
    fun tab(s: Screen) { stack.clear(); stack.add(Screen.Browse); if (s != Screen.Browse) stack.add(s) }
    fun back() { if (stack.size > 1) stack.removeAt(stack.lastIndex) }
    fun say(s: String) { scope.launch { snack.currentSnackbarData?.dismiss(); snack.showSnackbar(s, withDismissAction = true) } }

    /** Runs one action at a time and shows a readable message if it fails. */
    fun act(done: String? = null, f: suspend () -> Unit) {
        if (busy) return
        busy = true
        scope.launch {
            try { f(); done?.let(::say) }
            catch (e: CancellationException) { throw e }
            catch (e: UserError) { say(e.message!!) }
            catch (e: Exception) { say("Something went wrong. Check your internet and try again.") }
            finally { busy = false }
        }
    }
}

val Green = Color(0xFF1F4D3F)
val Orange = Color(0xFFB9540F)
val Paper = Color(0xFFFBF7F0)
private val colors = lightColorScheme(
    primary = Green, onPrimary = Color.White, primaryContainer = Color(0xFFDCE9E1), onPrimaryContainer = Color(0xFF12352B),
    secondary = Orange, onSecondary = Color.White, secondaryContainer = Color(0xFFFCE3CF), onSecondaryContainer = Color(0xFF4F2305),
    background = Paper, surface = Paper, onSurface = Color(0xFF22241F), onSurfaceVariant = Color(0xFF585B52),
    surfaceContainerLow = Color.White, surfaceContainer = Color(0xFFF3EDE2), surfaceContainerHigh = Color(0xFFF7F2E9),
    surfaceContainerHighest = Color(0xFFEDE7DB), outline = Color(0xFF85887D), outlineVariant = Color(0xFFDDD6C8),
)

@Composable
fun KamalaTheme(content: @Composable () -> Unit) = MaterialTheme(colors, content = content)

@Composable
fun KamalaApp(s: AppState) = KamalaTheme {
    val me by s.api.me.collectAsState()
    val screen = s.stack.last()
    val holder = rememberSaveableStateHolder()
    BackHandler(s.stack.size > 1) { s.back() }
    val tabs = buildList {
        add(Triple(Screen.Browse, "Browse", Icons.Default.Home))
        add(Triple(Screen.Enquiries, "Enquiries", Icons.Default.Email))
        add(Triple(Screen.Sell, "Sell", Icons.Default.AddCircle))
        add(Triple(Screen.Account, "Account", Icons.Default.Person))
        if (me?.isOffice == true) add(Triple(Screen.OfficeDesk, "Office", Icons.Default.Star))
    }
    val isTab = tabs.any { it.first == screen }
    Scaffold(
        snackbarHost = { SnackbarHost(s.snack) },
        bottomBar = {
            if (isTab) NavigationBar(containerColor = MaterialTheme.colorScheme.surfaceContainer) {
                tabs.forEach { (to, name, icon) ->
                    NavigationBarItem(screen == to, { s.tab(to) }, { Icon(icon, null) }, label = { Text(name, maxLines = 1, fontSize = 11.sp) })
                }
            }
        },
        contentWindowInsets = WindowInsets.safeDrawing,
    ) { pad ->
        Column(Modifier.padding(pad).consumeWindowInsets(pad).fillMaxSize()) {
            if (s.api.demo) DemoBar(s, me)
            if (s.busy) LinearProgressIndicator(Modifier.fillMaxWidth())
            holder.SaveableStateProvider(screen.key()) {
                when (screen) {
                    Screen.Browse -> BrowseScreen(s)
                    Screen.Enquiries -> EnquiriesScreen(s, me)
                    Screen.Sell -> EditScreen(s, me, Listing())
                    Screen.Account -> AccountScreen(s, me)
                    Screen.OfficeDesk -> OfficeScreen(s, me)
                    is Screen.Detail -> DetailScreen(s, me, screen.l)
                    is Screen.Edit -> EditScreen(s, me, screen.l)
                    is Screen.Chat -> ChatScreen(s, me, screen.dealId)
                    Screen.Terms -> TermsScreen(s)
                }
            }
        }
    }
    s.form?.invoke()
}

private fun Screen.key() = when (this) {
    is Screen.Detail -> "d${l.id}"; is Screen.Edit -> "e${l.id}-${l.updatedAt}"; is Screen.Chat -> "c$dealId"; else -> this::class.java.name
}

@Composable
private fun DemoBar(s: AppState, me: Me?) {
    val demo = s.api as DemoBackend
    Row(Modifier.fillMaxWidth().background(MaterialTheme.colorScheme.secondaryContainer).padding(horizontal = 12.dp),
        verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
        Text("DEMO. Try as:", Modifier.weight(1f), style = MaterialTheme.typography.labelMedium)
        demo.people.forEach { p ->
            FilterChip(me?.uid == p.uid, { demo.actAs(p.uid); s.tab(if (p.isOffice) Screen.OfficeDesk else Screen.Browse) },
                { Text(p.name.removePrefix("Demo ")) })
        }
    }
}

// ---------- shared pieces ----------

/** A small form over the whole screen. Drawn in the app's own window so it can be tested and moves with the keyboard. */
@Composable
fun FormDialog(s: AppState, close: () -> Unit, title: String, ok: String, enabled: Boolean, onOk: () -> Unit, content: @Composable ColumnScope.() -> Unit) {
    val body by rememberUpdatedState<@Composable () -> Unit> {
        BackHandler { close() }
        Box(Modifier.fillMaxSize().background(Color(0x99000000)).clickable(remember { MutableInteractionSource() }, null, onClickLabel = "Close") { close() }.safeDrawingPadding().padding(20.dp), Alignment.Center) {
            Surface(Modifier.widthIn(max = 460.dp).pointerInput(Unit) { detectTapGestures { } }, shape = RoundedCornerShape(20.dp), color = Paper) {
                Column(Modifier.verticalScroll(rememberScrollState()).padding(20.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(title, style = MaterialTheme.typography.titleLarge)
                    content()
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.End)) {
                        TextButton(close) { Text("Cancel") }
                        Button(onOk, enabled = enabled) { Text(ok) }
                    }
                }
            }
        }
    }
    DisposableEffect(Unit) { s.form = { body() }; onDispose { s.form = null } }
}

@Composable
fun TopBack(s: AppState, title: String, trailing: @Composable RowScope.() -> Unit = {}) =
    Row(Modifier.fillMaxWidth().padding(4.dp), verticalAlignment = Alignment.CenterVertically) {
        IconButton({ s.back() }) { Icon(Icons.AutoMirrored.Filled.ArrowBack, "Back") }
        Text(title, Modifier.weight(1f), style = MaterialTheme.typography.titleMedium, maxLines = 1, overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis)
        trailing()
    }

@Composable
fun Heading(t: String) = Text(t, style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold, color = Green)

@Composable
fun Empty(title: String, body: String, action: String? = null, onAction: () -> Unit = {}) =
    Column(Modifier.fillMaxWidth().padding(32.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Text(title, style = MaterialTheme.typography.titleMedium)
        Text(body, color = MaterialTheme.colorScheme.onSurfaceVariant, textAlign = androidx.compose.ui.text.style.TextAlign.Center)
        if (action != null) Button(onAction) { Text(action) }
    }

@Composable
fun Loading() = Box(Modifier.fillMaxWidth().padding(48.dp), Alignment.Center) { CircularProgressIndicator() }

@Composable
fun Tag(text: String, bg: Color = MaterialTheme.colorScheme.primaryContainer, fg: Color = MaterialTheme.colorScheme.onPrimaryContainer, icon: ImageVector? = null) =
    Row(Modifier.clip(RoundedCornerShape(6.dp)).background(bg).padding(horizontal = 8.dp, vertical = 3.dp), verticalAlignment = Alignment.CenterVertically) {
        if (icon != null) { Icon(icon, null, Modifier.size(14.dp), tint = fg); Spacer(Modifier.width(4.dp)) }
        Text(text, color = fg, style = MaterialTheme.typography.labelMedium)
    }

@Composable
fun StatusTag(l: Listing) = when (l.status) {
    "live" -> Tag("For sale")
    "sold" -> Tag("Sold", Color(0xFF4A4C46), Color.White)
    else -> Tag(listingLabel(l.status), MaterialTheme.colorScheme.secondaryContainer, MaterialTheme.colorScheme.onSecondaryContainer)
}

@Composable
fun Picture(p: Pic?, type: String, modifier: Modifier, label: String?, fit: ContentScale = ContentScale.Crop) {
    val bmp = remember(p) { p?.let { runCatching { android.graphics.BitmapFactory.decodeByteArray(it.bytes, 0, it.bytes.size)?.asImageBitmap() }.getOrNull() } }
    if (bmp != null) Image(bmp, label, modifier, contentScale = fit) else NoPhoto(type, modifier)
}

/** Hills of Kamalanagar with a simple shape for the property type, used when there is no photo. */
@Composable
private fun NoPhoto(type: String, modifier: Modifier) = Canvas(modifier.background(Color(0xFFF6DFC4)).clip(RectangleShape)) {
    val w = size.width; val h = size.height
    drawCircle(Color(0xFFEE8434), h * .12f, Offset(w * .8f, h * .26f))
    hill(Color(0xFFA9C3AE), .62f, .30f, .55f, .42f); hill(Color(0xFF6E9A80), .66f, .52f, .46f, .66f); hill(Green, .80f, .74f, .84f, .72f)
    val c = Offset(w / 2, h * .80f); val u = h * .17f; val wall = Color(0xFFFBF7F0)
    fun box(x: Float, ww: Float, hh: Float) = drawRect(wall, Offset(c.x + x * u, c.y - hh * u), Size(ww * u, hh * u))
    fun hole(x: Float, y: Float, ww: Float, hh: Float) = drawRect(Green, Offset(c.x + x * u, c.y - y * u), Size(ww * u, hh * u))
    when (type) {
        "House" -> {
            box(-1f, 2f, 1.2f); hole(-.2f, .8f, .4f, .8f)
            drawPath(Path().apply { moveTo(c.x - 1.4f * u, c.y - 1.2f * u); lineTo(c.x, c.y - 2.2f * u); lineTo(c.x + 1.4f * u, c.y - 1.2f * u); close() }, Orange)
        }
        "Shop" -> { box(-1.4f, 2.8f, 1.5f); hole(-1.1f, .9f, 1.3f, .7f); hole(.5f, .9f, .6f, .9f); drawRect(Orange, Offset(c.x - 1.6f * u, c.y - 1.5f * u), Size(3.2f * u, .35f * u)) }
        "Building" -> { box(-1f, 2f, 2.8f); for (r in 0..2) for (k in 0..1) hole(-.7f + k * .9f, 2.5f - r * .85f, .5f, .45f) }
        "Farm" -> for (i in -2..2) { val x = c.x + i * 1.1f * u; drawRect(wall, Offset(x - .06f * u, c.y - .6f * u), Size(.12f * u, .6f * u)); drawCircle(Color(0xFF9CC98B), .42f * u, Offset(x, c.y - .9f * u)); drawCircle(Color(0xFFEE8434), .1f * u, Offset(x + .12f * u, c.y - .85f * u)) }
        else -> for (i in -2..2) { val x = c.x + i * 1.0f * u; drawRect(wall, Offset(x - .06f * u, c.y - .8f * u), Size(.12f * u, .8f * u)); if (i < 2) drawRect(wall, Offset(x, c.y - .55f * u), Size(u, .08f * u)) }
    }
}

private fun DrawScope.hill(c: Color, y0: Float, y1: Float, y2: Float, y3: Float) = drawPath(Path().apply {
    val w = size.width; val h = size.height
    moveTo(0f, h * y0); cubicTo(w * .3f, h * y1, w * .6f, h * y2, w, h * y3); lineTo(w, h); lineTo(0f, h); close()
}, c)

@Composable
fun Choice(label: String, options: List<String>, value: String, onPick: (String) -> Unit, modifier: Modifier = Modifier) {
    var open by remember { mutableStateOf(false) }
    @OptIn(ExperimentalMaterial3Api::class)
    ExposedDropdownMenuBox(open, { open = it }, modifier) {
        OutlinedTextField(value, {}, Modifier.menuAnchor(MenuAnchorType.PrimaryNotEditable).fillMaxWidth(), readOnly = true, singleLine = true,
            label = { Text(label) }, trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(open) })
        ExposedDropdownMenu(open, { open = false }) { options.forEach { o -> DropdownMenuItem({ Text(o) }, { onPick(o); open = false }) } }
    }
}

@Composable
fun CallOffice(s: AppState, about: String, modifier: Modifier = Modifier) {
    val office by s.api.office.collectAsState()
    val ctx = LocalContext.current
    val o = office ?: return
    Row(modifier, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        if (o.phone.isNotBlank()) OutlinedButton({ ctx.open(s, Intent(Intent.ACTION_DIAL, Uri.parse("tel:+91${o.phone}"))) }, Modifier.weight(1f)) {
            Icon(Icons.Default.Call, null, Modifier.size(18.dp)); Spacer(Modifier.width(6.dp)); Text("Call office", maxLines = 1)
        }
        if (o.whatsapp.isNotBlank()) OutlinedButton({ ctx.open(s, whatsapp(o.whatsapp, about)) }, Modifier.weight(1f)) { Text("WhatsApp office", maxLines = 1) }
    }
}

fun whatsapp(phone: String, text: String) = Intent(Intent.ACTION_VIEW, Uri.parse("https://wa.me/91$phone?text=${Uri.encode(text)}"))
fun Context.open(s: AppState, i: Intent) = try { startActivity(i) } catch (e: android.content.ActivityNotFoundException) { s.say("No app on this phone can open this.") }

fun ago(t: Long): String = android.text.format.DateUtils.getRelativeTimeSpanString(t, System.currentTimeMillis(), 60_000).toString()
