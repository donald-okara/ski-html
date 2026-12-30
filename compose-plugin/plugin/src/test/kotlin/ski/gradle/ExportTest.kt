package ski.gradle

import org.gradle.api.GradleException
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.File

class ExportTest {
    @get:Rule val folder = TemporaryFolder()

    @Test fun `a talk's folder means its artifacts folder`() {
        val talk = folder.newFolder("talk")
        assertEquals(talk, place("talk", folder.root))
        File(talk, "talk.md").writeText("# Hi")
        assertEquals(File(talk, "artifacts"), place("talk", folder.root))
        assertEquals(File(talk, "artifacts"), place("${talk.path}/artifacts", folder.root))
    }

    @Test fun `asks for a folder in plain words`() {
        assertTrue(assertThrows(GradleException::class.java) { place(null, folder.root) }.message!!.contains("--to path/to/my-talk"))
        assertThrows(GradleException::class.java) { place(folder.newFile("a.txt").path, folder.root) }
    }

    @Test fun `artifact json says if there is a live version, and why not`() {
        val drawn = "{\n  \"name\": \"a\",\n  \"width\": 10,\n  \"height\": 20\n}\n"
        val still = Details.finish(drawn, "garden-app", null, Missing("Android-only project", chosen = true))
        assertTrue(still, "\"interactive\": { \"available\": false, \"chosen\": true, \"reason\": \"Android-only project\" }" in still)
        assertTrue(still, "\"video\": { \"available\": true }" in still)
        assertEquals("garden-app", Details.word(still, "from"))
        val live = Details.finish(drawn, "bakery-shared", Missing("Not chosen", chosen = false), null)
        assertEquals("_live/bakery-shared", Details.word(live, "live"))
        assertNull(Details.missing(live, "interactive"))
        assertFalse(Details.missing(live, "video")!!.chosen)
        // Finished twice is the same as once, also when it was live before.
        assertEquals(still, Details.finish(Details.finish(live, "bakery-shared", null, null), "garden-app", null, Missing("Android-only project", chosen = true)))
        // One from before there was a choice.
        assertTrue(Details.missing("{ \"interactive\": { \"available\": false, \"reason\": \"x\" } }", "interactive")!!.chosen)
    }

    @Test fun `a demo that is no longer live leaves the list, and the app goes with the last one`() {
        val app = folder.newFolder("site", "_live", "bakery-shared")
        val live = LiveFolder(File(folder.root, "site"), "bakery-shared")
        val size = Details.size("{\"width\": 10, \"height\": 20}")
        live.write(mapOf("a" to size, "b" to size))
        live.forget("c")
        live.forget("a")
        assertEquals(setOf("b"), live.sizes.keys)
        live.forget("b")
        assertFalse(app.exists() || app.parentFile.exists())
        // Another app's live version, and a folder that Ski didn't make, stay.
        File(folder.newFolder("site", "_live", "other"), "mine.txt").writeText("")
        LiveFolder(File(folder.root, "site"), "other").forget("b")
        assertTrue(File(folder.root, "site/_live/other/mine.txt").isFile)
    }

    @Test fun `sizes can be read back`() {
        val sizes = mapOf("a" to Details.size("{\"width\": 10, \"height\": 20, \"dark\": true}"))
        assertEquals(sizes, Details.sizes(Details.write(sizes)))
    }

    @Test fun `finds ffmpeg on the path, where it usually is, or where it is named`() {
        val here = folder.newFolder("bin")
        assertNull(Ffmpeg.find(null, here.path, emptyList()))
        val tool = File(here, if (System.getProperty("os.name").startsWith("Windows")) "ffmpeg.exe" else "ffmpeg").apply { writeText(""); setExecutable(true) }
        assertEquals(tool.path, Ffmpeg.find(null, here.path, emptyList()))
        assertEquals(tool.path, Ffmpeg.find(null, "", listOf(here.path)))
        assertEquals(tool.path, Ffmpeg.find(tool.name, here.path, emptyList()))
        assertEquals(tool.path, Ffmpeg.find(tool.path, "", emptyList()))
        // The one that was named and isn't there is not swapped for another.
        assertNull(Ffmpeg.find("/x/ffmpeg", here.path, emptyList()))
        assertTrue("/x/ffmpeg" in Ffmpeg.missing("/x/ffmpeg"))
    }
}
