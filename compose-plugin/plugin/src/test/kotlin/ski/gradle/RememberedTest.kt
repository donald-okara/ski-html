package ski.gradle

import org.gradle.testkit.runner.GradleRunner
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.File

/** Gradle remembers how it set a build up. What may change between two runs has to be looked at again in each. */
class RememberedTest {
    @get:Rule val folder = TemporaryFolder()

    @Test fun `says nothing about ffmpeg to who only wants stills`() {
        val project = folder.newFolder("app")
        File(project, "settings.gradle").writeText("")
        val build = File(project, "build.gradle")
        val code = File(project, "src/main/kotlin/A.kt").apply { parentFile.mkdirs() }
        fun marker(says: String) = code.writeText("@SkiDemo(name = \"a\", title = \"A\", alt = \"A\"$says) @Composable fun A() {}")
        fun look(ski: String): Boolean {
            build.writeText("plugins { id 'com.github.donald-okara.ski-html' }\nski { ffmpeg = '/not/here/ffmpeg'; $ski }\ntasks.named('skiLook') { whyNot.set('') }")
            return "No videos this time" in GradleRunner.create().withProjectDir(project).withPluginClasspath()
                .withArguments("skiExport", "-x", "skiPlace", "--to", "talk", "--configuration-cache", "--continue", "--console=plain").run { buildAndFail() }.output
        }
        marker("")
        assertTrue(look(""))
        assertFalse(look("video = false"))
        marker(", video = SkiChoice.Yes")
        assertTrue("one demo wants it, and Gradle remembered the last run", look("video = false"))
        marker(", video = SkiChoice.No")
        assertFalse(look(""))
        // A name that is not there stops the build, and doesn't pass in silence.
        build.writeText("plugins { id 'com.github.donald-okara.ski-html' }\nski { vidoe = false }")
        assertTrue("vidoe" in GradleRunner.create().withProjectDir(project).withPluginClasspath().withArguments("tasks").buildAndFail().output)
    }

    @Test fun `sees an ffmpeg that was installed or removed since, with the configuration cache`() {
        val project = folder.newFolder("app")
        val tool = File(project, "bin/ffmpeg")
        File(project, "settings.gradle").writeText("")
        // The plugin's own task, in a project with nothing to draw: only the look at the start.
        File(project, "build.gradle").writeText(
            """
            plugins { id 'com.github.donald-okara.ski-html' }
            ski { ffmpeg = '${tool.path.replace("\\", "/")}' }
            tasks.named('skiLook') { whyNot.set('') }
            """.trimIndent(),
        )
        fun look() = GradleRunner.create().withProjectDir(project).withPluginClasspath()
            .withArguments("skiExport", "-x", "skiPlace", "--to", "talk", "--configuration-cache", "--continue", "--console=plain").run { buildAndFail() }.output
        fun found() = File(project, "build/ski/ffmpeg.txt").readText()

        val without = look()
        assertTrue(without, "No videos this time" in without && "stored" in without)
        assertEquals("", found())

        tool.parentFile.mkdirs()
        tool.writeText("")
        tool.setExecutable(true)
        val with = look()
        assertTrue(with, "Reusing configuration cache" in with && "No videos this time" !in with)
        assertEquals(tool.path, File(found()).path)

        tool.delete()
        val again = look()
        assertTrue(again, "Reusing configuration cache" in again && "No videos this time" in again)
        assertEquals("", found())
    }
}
