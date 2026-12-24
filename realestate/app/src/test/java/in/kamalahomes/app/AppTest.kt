package `in`.kamalahomes.app

import android.graphics.Bitmap
import android.view.View
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.test.core.app.ApplicationProvider
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import org.junit.Assert.*
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import java.io.File

/** Drives the real screens as buyer, seller and office. -Dshots=DIR also saves pictures. */
@RunWith(RobolectricTestRunner::class)
class AppTest {
    @get:Rule val r = createAndroidComposeRule<MainActivity>()

    private fun shot(name: String) {
        val dir = System.getProperty("shots").orEmpty().ifEmpty { return }
        r.waitForIdle()
        r.runOnUiThread {
            val v: View = r.activity.window.decorView
            val b = Bitmap.createBitmap(v.width, v.height, Bitmap.Config.ARGB_8888)
            v.draw(android.graphics.Canvas(b))
            File(dir).mkdirs(); File(dir, "$name.png").outputStream().use { b.compress(Bitmap.CompressFormat.PNG, 100, it) }
        }
    }
    private fun tap(t: String) = r.onAllNodesWithText(t).filterToOne(hasClickAction()).performClick()
    private fun tapScroll(t: String) = r.onAllNodesWithText(t).filterToOne(hasClickAction()).performScrollTo().performClick()
    private fun type(label: String, v: String) = r.onNode(hasText(label) and hasSetTextAction()).performScrollTo().performTextReplacement(v)

    @Test fun buyerMakesOffer() {
        shot("1-browse")
        r.onNodeWithText("Sample: house site above the school").assertDoesNotExist()
        r.onNodeWithText("Sample: roadside plot near the market").performClick()
        shot("2-detail")
        tap("Ask or make an offer")
        type("Your offer in lakh (optional)", "42.5")
        type("Message", "Call me on 98765 43210")
        shot("2b-offer")
        tap("Send")
        r.onNodeWithText("Call me on [number hidden]\nMy offer: ₹42.5 lakh").assertExists()
        shot("3-chat")
        r.onNodeWithText("Buyer: Demo Buyer", substring = true).assertDoesNotExist()
    }

    @Test fun sellerListsAndOfficeApproves() {
        tap("Seller"); tap("Sell"); shot("4-sell")
        tapScroll("Send to office for approval")
        r.onNodeWithText("Still needed: title, price, size, place, agreement to the terms").assertExists()
        r.onNodeWithText("Tick this box to continue").assertExists()
        type("Title", "Test plot"); type("Price in lakh", "30"); type("Size", "1200"); type("Place", "Kamalanagar II")
        r.onNodeWithText("I own this property", substring = true).performScrollTo().performClick()
        shot("5-sell-filled")
        tapScroll("Send to office for approval")
        r.onNodeWithText("Test plot").assertExists(); shot("6-account")
        tap("Browse"); r.onNodeWithText("Test plot").assertDoesNotExist()
        r.onAllNodesWithText("Office").onFirst().performClick(); shot("7-office")
        r.onNodeWithContentDescription("Dismiss").performClick()
        r.onNode(hasScrollToNodeAction() and hasAnyDescendant(hasText("Approve"))).performScrollToNode(hasText("Test plot"))
        r.onAllNodesWithText("Approve").onLast().performScrollTo().performClick()
        tap("Browse"); r.onNodeWithText("Test plot").assertExists()
    }

    @Test fun officeClosesDealAndSeesCommission() {
        r.onAllNodesWithText("Office").onFirst().performClick()
        tap("Deals (1)"); r.onNodeWithText("Sample: 3-room RCC house with garden").performClick()
        r.onNodeWithText("Buyer: Demo Buyer", substring = true).assertExists()
        shot("8-deal")
        tap("Price agreed"); r.waitForIdle()
        tap("Sold"); type("Price in lakh", "65"); tap("OK")
        r.onNodeWithText("Sold for ₹65 lakh. Commission ₹1,30,000").assertExists()
        r.onNodeWithText("Commission received").performClick()
        r.onNodeWithContentDescription("Back").performClick()
        r.onNodeWithText("₹1.3 lakh").assertExists(); shot("9-office-money")
        val l = runBlocking { DemoBackendProbe.of(r.activity).allListings().first() }!!.first { it.id == "d2" }
        assertEquals("sold", l.status)
    }

    @Test fun signedOutUserIsAskedToSignIn() {
        tap("Account"); tapScroll("Sign out"); shot("10-signin")
        tap("Browse"); r.onNodeWithText("Sample: roadside plot near the market").performClick()
        tap("Ask or make an offer")
        r.onNodeWithText("You need an account only to sell or to contact a seller.").assertExists()
    }

    @Test fun photosShrink() {
        val big = Bitmap.createBitmap(4000, 3000, Bitmap.Config.ARGB_8888)
        val rnd = java.util.Random(1); val c = android.graphics.Canvas(big); val p = android.graphics.Paint()
        repeat(20000) { p.color = rnd.nextInt() or (0xFF shl 24); c.drawCircle(rnd.nextFloat() * 4000, rnd.nextFloat() * 3000, 40f, p) }
        val ctx = ApplicationProvider.getApplicationContext<android.app.Application>()
        val f = File(ctx.cacheDir, "big.jpg"); f.outputStream().use { big.compress(Bitmap.CompressFormat.JPEG, 95, it) }
        val pic = Images.load(ctx, android.net.Uri.fromFile(f))!!
        assertTrue("${pic.bytes.size}", pic.bytes.size <= Images.MAX_PHOTO)
        assertTrue(Images.thumb(pic).bytes.size <= Images.MAX_THUMB)
    }
}

object DemoBackendProbe {
    fun of(a: MainActivity) = androidx.lifecycle.ViewModelProvider(a)[AppModel::class.java].state.api
}
