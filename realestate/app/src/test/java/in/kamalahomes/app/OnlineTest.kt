package `in`.kamalahomes.app

import android.app.Application
import android.os.Looper
import androidx.test.core.app.ApplicationProvider
import com.google.firebase.FirebaseApp
import com.google.firebase.FirebaseOptions
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FirebaseFirestore
import kotlinx.coroutines.*
import kotlinx.coroutines.flow.*
import org.junit.Assert.*
import org.junit.Assume.assumeTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config

/** The real online code against the Firebase emulators, with the real security rules. Run with firebase/run-online-test.sh */
@RunWith(RobolectricTestRunner::class)
@Config(application = Application::class)
class OnlineTest {
    private fun phone(name: String): FirebaseBackend {
        val ctx = ApplicationProvider.getApplicationContext<Application>()
        val app = FirebaseApp.initializeApp(ctx, FirebaseOptions.Builder().setProjectId("demo-kamala").setApplicationId("1:1:android:1").setApiKey("fake").build(), name)
        val auth = FirebaseAuth.getInstance(app).apply { useEmulator("127.0.0.1", 9099) }
        val db = FirebaseFirestore.getInstance(app).apply { useEmulator("127.0.0.1", 8080) }
        return FirebaseBackend(auth, db, CoroutineScope(SupervisorJob() + Dispatchers.IO))
    }

    private fun run(f: suspend () -> Unit) {
        val job = CoroutineScope(Dispatchers.IO).async { withTimeout(90_000) { f() } }
        while (!job.isCompleted) { shadowOf(Looper.getMainLooper()).idle(); Thread.sleep(5) }
        runBlocking { job.await() }
    }
    private suspend fun <T> Flow<T>.until(what: String, ok: (T) -> Boolean): T =
        try { withTimeout(15_000) { first(ok) } } catch (_: TimeoutCancellationException) { throw AssertionError("Timed out: $what") }

    @Test fun wholeSale() {
        assumeTrue(System.getenv("FIRESTORE_EMULATOR_HOST") != null)
        val boss = phone("boss"); val seller = phone("seller"); val buyer = phone("buyer")
        run {
            boss.officeMissing.until("no office yet") { it }
            boss.signUp("Boss", "9000000003", "boss@example.com", "secret1")
            boss.saveOffice(Office(name = "Kamala Homes", phone = "9000000003", whatsapp = "9000000003", commissionPct = 2.0))
            boss.me.until("boss is office") { it?.isOffice == true }

            seller.signUp("Seller", "9000000002", "seller@example.com", "secret2")
            seller.office.until("seller sees office") { it != null }
            seller.me.until("seller profile") { it?.phone == "9000000002" }
            try { seller.saveOffice(Office(name = "Fake")); fail("seller took the office") } catch (_: UserError) {}
            val pics = List(5) { Pic(ByteArray(200_000) { i -> i.toByte() }) }
            seller.submit(Listing(title = "Plot", price = 5_000_000, area = 1200.0, locality = "Kamalanagar", description = "ring 98765 43210", docType = DOC_TYPES[0], thumb = Pic(ByteArray(30_000))),
                Contact("Seller", "9000000002", "LSC 1", "by the school"), pics)

            assertEquals(0, buyer.publicListings().until("public list") { it != null }!!.size)
            val waiting = boss.allListings().until("boss sees it") { it?.size == 1 }!!.single()
            assertEquals("ring [number hidden]", waiting.description)
            assertEquals("LSC 1", boss.contact(waiting.id)!!.docNumber)
            assertEquals(5, boss.photos(waiting).size)
            boss.review(waiting, "live", true, "")

            val live = buyer.publicListings().until("buyer sees it") { it?.size == 1 }!!.single()
            assertTrue(live.verified); assertEquals(200_000, buyer.photos(live)[4].bytes.size)
            buyer.signUp("Buyer", "9000000001", "buyer@example.com", "secret3")
            buyer.signOut(); buyer.me.until("signed out") { it == null }
            try { buyer.signIn("buyer@example.com", "wrong00"); fail() } catch (e: UserError) { assertEquals("Wrong email or password.", e.message) }
            buyer.signIn("buyer@example.com", "secret3")
            assertTrue(runCatching { buyer.contact(live.id) }.isFailure)
            val id = buyer.openDeal(live, "hello", 4_500_000)
            assertEquals(id, buyer.openDeal(live, "hello again", 0))

            val sd = seller.myDeals().until("seller sees deal") { it?.size == 1 }!!.single()
            assertEquals(4_500_000L, sd.offer)
            seller.send(sd, "come and see")
            boss.send(sd, "visit Saturday, call 9000000003")
            assertEquals(listOf("buyer", "buyer", "seller", "office"), buyer.messages(id).until("chat") { it.size == 4 }.map { it.role })
            assertEquals("9000000001", boss.person(sd.buyerUid)!!.phone)

            boss.moveDeal(sd, "agreed")
            val agreed = boss.deal(id).until("agreed") { it?.status == "agreed" }!!
            assertTrue(runCatching { seller.deleteAccount("secret2") }.exceptionOrNull() is UserError)
            boss.moveDeal(agreed, "closed", 4_800_000, commissionOn(4_800_000, agreed.commissionPct))
            assertEquals(96_000L, boss.deal(id).until("closed") { it?.status == "closed" }!!.commission)
            boss.setCommissionPaid(agreed, true)
            buyer.publicListings().until("sold") { it?.single()?.status == "sold" }
            try { buyer.openDeal(live, "again", 0); fail() } catch (_: UserError) {}

            // Edit with fewer photos, then take down by deleting the account.
            seller.submit(Listing(title = "Second", price = 100_000, area = 1.0, locality = "x"), Contact("Seller", "9000000002"), pics.take(3))
            val second = seller.myListings().until("second") { it?.size == 2 }!!.first { it.title == "Second" }
            seller.submit(second.copy(title = "Second b"), Contact("Seller", "9000000002"), pics.take(1))
            val edited = seller.myListings().until("edited") { a -> a!!.any { it.title == "Second b" } }!!.first { it.title == "Second b" }
            assertEquals(1, seller.photos(edited).size)
            seller.deleteAccount("secret2")
            boss.allListings().until("withdrawn") { a -> a!!.any { it.id == second.id && it.status == "withdrawn" } }
        }
    }
}
