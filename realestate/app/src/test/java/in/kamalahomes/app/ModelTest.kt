package `in`.kamalahomes.app

import org.junit.Assert.*
import org.junit.Test

class ModelTest {
    @Test fun moneyIsIndian() {
        assertEquals("₹45.5 lakh", money(4_550_000)); assertEquals("₹70 lakh", money(7_000_000))
        assertEquals("₹1.2 crore", money(12_000_000)); assertEquals("₹95,000", money(95_000))
        assertEquals("45,50,000", indian(4_550_000)); assertEquals("999", indian(999)); assertEquals("1,00,000", indian(100_000))
    }
    @Test fun lakhInput() {
        assertEquals(4_550_000L, lakhToRupees("45.5")); assertEquals(3_333_000L, lakhToRupees(" 33.33 "))
        for (bad in listOf("", "0", "-3", "abc", "45,5", "9999999999999")) assertNull(bad, lakhToRupees(bad))
    }
    @Test fun commission() { assertEquals(100_000L, commissionOn(5_000_000, 2.0)); assertEquals(56_250L, commissionOn(3_750_000, 1.5)) }
    @Test fun phonesAreHidden() {
        for (p in listOf("9876543210", "98765 43210", "+91 98765-43210", "9 8 7 6 5 4 3 2 1 0")) assertEquals("call [number hidden] now", hidePhones("call $p now"))
        assertEquals("price 4550000, 2400 sq ft", hidePhones("price 4550000, 2400 sq ft"))
    }
    @Test fun phoneInput() {
        assertEquals("9876543210", cleanPhone("+91 98765 43210")); assertEquals("9876543210", cleanPhone("09876543210"))
        assertEquals("9187654321", cleanPhone("9187654321")); assertNull(cleanPhone("12345")); assertNull(cleanPhone("1234567890"))
    }
    @Test fun filters() {
        val a = listOf(Listing("1", title = "Plot", price = 30, createdAt = 1), Listing("2", title = "Big house", type = "House", price = 60, createdAt = 2),
            Listing("3", title = "Old plot", price = 10, createdAt = 3, status = "sold"))
        fun ids(f: Filter) = a.apply(f).joinToString("") { it.id }
        assertEquals("213", ids(Filter())); assertEquals("13", ids(Filter(text = "PLOT "))); assertEquals("2", ids(Filter(type = "House")))
        assertEquals("13", ids(Filter(maxPrice = 30))); assertEquals("213", ids(Filter(sort = "Highest price")))
    }
}
