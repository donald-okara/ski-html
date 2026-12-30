package ski.render

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class FailureTest {
    private fun why(e: Throwable) = reasonFor(e, FailureTest::class.java)

    @Test fun `what Ski says itself is enough`() = assertEquals("Its touch finds nothing.", why(RuntimeException("around it", Oops("Its touch finds nothing."))))

    @Test fun `plain words come first, and the real error always stands below`() {
        val model = why(RuntimeException("outside", IllegalStateException("No ViewModelStoreOwner was provided via LocalViewModelStoreOwner")))
        assertTrue(model, model.startsWith("It asks for a view model"))
        assertTrue(model, "\nThe error: java.lang.IllegalStateException: No ViewModelStoreOwner was provided" in model)
        assertTrue(why(java.net.UnknownHostException("api.example.com")).startsWith("It uses the network"))
        assertTrue(why(NotImplementedError()).startsWith("It has a TODO()"))
        assertTrue(why(IllegalStateException("CompositionLocal LocalUser not present")).startsWith("It needs something that your app puts around it"))
    }

    @Test fun `without plain words, the first line of the error and the place in the person's own code`() {
        val odd = why(IllegalArgumentException("odd\nsecond line"))
        assertTrue(odd, odd.startsWith("The error: java.lang.IllegalArgumentException: odd\n"))
        assertFalse(odd, "second line" in odd)
        assertTrue(odd, Regex("It happened at FailureTest\\.kt, line \\d+").containsMatchIn(odd))
    }
}
