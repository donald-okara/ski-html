package ski.gradle

import org.gradle.api.logging.configuration.ConsoleOutput
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.File
import java.util.Properties

class ReportTest {
    @get:Rule val folder = TemporaryFolder()
    private val talk by lazy { folder.newFolder("my talk").also { File(it, "talk.md").writeText("") } }
    private val card = Placed("plant-card", video = true, live = false, fullScreen = false)
    private val screen = Placed("garden", video = true, live = true, fullScreen = true)

    private fun report(
        site: File = File(talk, "artifacts"), placed: List<Placed> = listOf(card, screen), failed: List<Failed> = emptyList(), problems: List<String> = emptyList(),
        howLive: String = "", megabytes: String? = null, noVideos: List<String> = emptyList(), oldVideos: Boolean = false,
    ) = Report(site, placed, failed, problems, howLive, megabytes, noVideos, oldVideos)

    private fun List<Line>.text() = joinToString("\n") { it.plain() }

    @Test fun `says what each demo got, and what to do next`() {
        val beside = report().beside().text()
        assertTrue(beside, beside.startsWith("2 demos ready\n"))
        assertTrue(beside, Regex("^plant-card +video, still +no phone$", RegexOption.MULTILINE).containsMatchIn(beside))
        assertTrue(beside, Regex("^garden +video, still, live +in a Pixel 8$", RegexOption.MULTILINE).containsMatchIn(beside))
        val below = report(megabytes = "14.2").below().text()
        for (words in listOf("In ${talk.path}", "14.2 MB", ":: demo plant-card", "ski present \"${talk.path}\"")) assertTrue(words, words in below)
        assertFalse(below, "Not live" in below || "No new videos" in below)
        assertTrue(report().fine)
    }

    @Test fun `says what is missing, and why`() {
        fun not(name: String, why: String, chosen: Boolean = true) = Placed(name, video = true, live = false, fullScreen = false, notLive = Missing(why, chosen))
        val android = report(placed = listOf(not("a", Report.ANDROID_ONLY))).below().text()
        assertTrue(android, "Not live: This module is only for Android" in android)
        val web = report(placed = listOf(not("a", "This module has no web target. Add: wasmJs { browser() }\nMore"))).below().text()
        assertTrue(web, "Not live: This module has no web target. Add: wasmJs { browser() }\nMore" in web)
        val one = report(placed = listOf(screen, not("a", Report.NOT_SHARED), not("b", Report.NOT_CHOSEN, chosen = false))).below().text()
        assertTrue(one, "Not live, a: The marked composable" in one && Report.NOT_CHOSEN !in one)
        // Nobody asked, so nothing is missing. At most it says how.
        val quiet = report(placed = listOf(not("a", Report.ANDROID_ONLY, chosen = false))).below().text()
        assertFalse(quiet, "live" in quiet.lowercase())
        assertTrue("\n\nAdd live\n\n" in report(placed = listOf(card), howLive = "Add live").below().text())
        val stills = report(noVideos = listOf("ffmpeg is not on this computer", "brew install ffmpeg"), oldVideos = true).below().text()
        assertTrue(stills, "because ffmpeg is not on this computer" in stills && "\n  brew install ffmpeg\n" in stills && "earlier export" in stills)
        val elsewhere = report(site = folder.newFolder("other")).below().text()
        assertTrue(elsewhere, "not a talk" in elsewhere && "ski present" !in elsewhere)
    }

    @Test fun `one failed demo doesn't hide the others, and the whole error is in a file`() {
        val drawn = folder.newFolder("drawn")
        val place = File(drawn, "_failed").apply { mkdirs() }
        for ((name, why) in listOf("one" to "The error: a\nIt happened at A.kt, line 3", "two" to "The error: b")) {
            val words = Properties().apply { setProperty("where", "Demo in A.kt"); setProperty("why", why) }
            File(place, "$name.properties").outputStream().use { words.store(it, null) }
        }
        val failed = Report.failures(drawn)
        assertEquals(listOf("one", "two"), failed.map { it.name })
        val some = report(failed = failed, problems = listOf("Something else."))
        assertFalse(some.fine)
        for (words in listOf("2 demos could not be drawn. The others are ready.", "Something else.", "one, Demo in A.kt\n  The error: a\n  It happened at A.kt, line 3\n  The whole error: ${File(place, "one.txt")}", "two, Demo in A.kt")) assertTrue(words, words in some.wrong())
        assertTrue(report(placed = emptyList(), failed = failed).wrong().startsWith("Nothing was exported. 2 demos could not be drawn."))
        assertEquals("", report().wrong())
        assertEquals(emptyList<Line>(), report(placed = emptyList(), failed = failed).below())
    }

    @Test fun `the picture is only for who asked for a rich console that can show it`() {
        val words = listOf(line("2 demos ready"))
        val env = mapOf("TERM" to "xterm-256color", "LANG" to "en_US.UTF-8")
        fun fits(console: ConsoleOutput = ConsoleOutput.Rich, more: Map<String, String> = emptyMap(), beside: List<Line> = words, windows: Boolean = false) = Sunguch.fits(console, env + more, beside, windows)
        assertTrue(fits())
        // Gradle doesn't say if Auto is a terminal or a file.
        assertFalse(fits(ConsoleOutput.Auto) || fits(ConsoleOutput.Plain))
        for (no in listOf("NO_COLOR" to "1", "TERM" to "dumb", "CI" to "true", "LC_ALL" to "C", "COLUMNS" to "30")) assertFalse(no.toString(), fits(more = mapOf(no)))
        assertFalse(fits(beside = listOf(line("x".repeat(60)))))
        assertFalse(fits(windows = true))
        assertTrue(fits(windows = true, more = mapOf("WT_SESSION" to "x")))
    }

    @Test fun `Sunguch is whole, and the words stand beside him`() {
        val rows = Sunguch.beside(Sunguch.lines(null), listOf(line("a"), line(), line("b"))).map { Regex("\u001b\\[[0-9;]*m").replace(it.plain(), "") }
        assertTrue(rows.size in 10..16)
        assertEquals(1, rows.filter { it.endsWith("a") || it.endsWith("b") }.map { it.length }.distinct().size)
        assertTrue(rows.joinToString("").all { it == ' ' || it in '\u2800'..'\u28ff' || it in "ab" })
        assertTrue(Sunguch.lines("truecolor").first().contains("\u001b[38;2;"))
    }
}
