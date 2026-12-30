package ski.gradle

import org.junit.Assert.assertEquals
import org.gradle.api.GradleException
import org.junit.Assert.assertFalse
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test

class SourceTest {
    private val file = """
        package com.example.shop
        // @SkiDemo(name = "in-a-comment")
        import ski.SkiDemo

        const val TAP = "tap"
        val brackets = ")(" + '"' + '('

        @SkiDemo(
            name = "one", // the name, "really"
            title = "One) (",
            touches = [SkiTouch(at = 1.0, tag = "a,b"), SkiTouch(at = 2.0, text = "name = x")],
        )
        @Composable
        private fun OneDemo() = Theme { One() }

        @Preview
        @SkiDemo(title = "Two", name = TAP, alt = "2")
        @Composable
        internal fun TwoDemo() { Two() }

        @Composable @ski.SkiDemo("three", "Three", "3") fun `Three demo`() {}
    """.trimIndent()

    @Test fun `finds the marked functions and their names`() = assertEquals(
        listOf("OneDemo" to "\"one\"", "TwoDemo" to "TAP", "`Three demo`" to "\"three\""),
        Source.marked(file).map { it.function to it.name },
    )

    @Test fun `finds the package`() = assertEquals("com.example.shop", Source.packageOf(file))

    @Test fun `keeps every line of the file where it was`() = assertTrue(Source.open(file).startsWith(file))

    @Test fun `the page calls the demos by their package`() {
        val page = Source.main("//DEMOS", listOf(file, "@SkiDemo(name = \"home\") @Composable fun Home() {}").map { it to Source.marked(it) })
        assertTrue(page, "com.example.shop.skiName_OneDemo -> com.example.shop.skiDemo_OneDemo()" in page)
        assertTrue(page, "        skiName_Home -> skiDemo_Home()" in page)
    }

    @Test fun `reads what a marker says about its video and its live version`() {
        fun marked(says: String, before: String = "") = Source.marked("package a.b\n$before\n@SkiDemo(name = \"x\", title = \"live = SkiChoice.No\", alt = \"\"$says) @Composable fun X() {}").single()
        for (module in listOf(true, false)) {
            assertEquals(module, marked("").wantsLive(module))
            assertEquals(module, marked(", live = SkiChoice.AsModule").wantsLive(module))
            for (yes in listOf(", live = SkiChoice.Yes", ", live = ski . SkiChoice.Yes /* No */", ",\n live = Yes,\n")) assertTrue(yes, marked(yes).wantsLive(module))
            assertTrue(marked(", live = Ja", "import ski.SkiChoice.Yes as Ja").wantsLive(module))
            assertFalse(marked(", live = SkiChoice.No, video = SkiChoice.Yes").wantsLive(module))
            assertTrue(marked(", video = SkiChoice.Yes").wantsVideo(module))
        }
        assertEquals("a.b.X", marked("").path("package a.b\n"))
        assertTrue(assertThrows(GradleException::class.java) { marked(", live = Maybe").wantsLive(true) }.message!!.contains("live = SkiChoice.Yes"))
    }

    @Test fun `only the demos that should be live get into the page`() {
        val chosen = Source.marked(file).take(1)
        val page = Source.main("//DEMOS", listOf(file to chosen))
        assertTrue(page, "OneDemo" in page && "TwoDemo" !in page)
        assertFalse("skiDemo_TwoDemo" in Source.open(file, chosen))
    }

    @Test fun `an app's own main steps aside`() {
        assertTrue(Source.hasMain("package a\nfun main() = x()"))
        assertFalse(Source.hasMain("package a\nclass A {\n    fun mainly() {}\n}\n// fun main()"))
        assertEquals("public suspend fun mainBeforeSki(args: Array<String>) {}", Source.renameMain("public suspend fun main(args: Array<String>) {}"))
    }

    @Test fun `takes what starts by itself out of a manifest`() = assertEquals(
        "<application><activity a=\"1\"/></application>",
        withoutStarters("<application><provider a=\"x>y\"/><activity a=\"1\"/><service b=\"2\"><intent-filter/></service><receiver c=\"3\"/></application>"),
    )
}
