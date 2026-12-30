package ski.gradle

import java.io.File
import java.util.Properties

/** One demo that is in its folder now. */
internal class Placed(val name: String, val video: Boolean, val live: Boolean, val fullScreen: Boolean, val notLive: Missing? = null)

/** One demo that could not be drawn. [trace] has the whole error. */
internal class Failed(val name: String, val where: String, val why: String, val trace: File)

/** What an export says when it is done. Every word of it is here, so it can be read and tested without an export. */
internal class Report(
    val site: File,
    val placed: List<Placed>,
    val failed: List<Failed>,
    /** What was wrong apart from single demos. */
    val problems: List<String>,
    /** How to get a live version, when it is possible and nobody asked. */
    val howLive: String,
    /** How big the live version is to download, in MB. */
    val megabytes: String?,
    /** Empty when ffmpeg was there. */
    val noVideos: List<String>,
    val oldVideos: Boolean,
) {
    private val talk = site.parentFile?.takeIf { site.name == "artifacts" && isTalk(it) }
    val fine get() = failed.isEmpty() && problems.isEmpty() && placed.isNotEmpty()

    /** Short lines, for next to the picture. */
    fun beside(): List<Line> {
        if (placed.isEmpty()) return emptyList()
        val width = placed.maxOf { it.name.length } + 3
        val got = placed.associateWith { listOfNotNull("video".takeIf { _ -> it.video }, "still", "live".takeIf { _ -> it.live }).joinToString(", ") }
        val gotWidth = got.values.maxOf { it.length } + 3
        return listOf(line(good("${many(placed.size)} ready")), line()) +
            placed.map { line(name(it.name), " ".repeat(width - it.name.length) + got[it]!!.padEnd(gotWidth) + if (it.fullScreen) "in a Pixel 8" else "no phone") }
    }

    fun below(): List<Line> = buildList {
        if (placed.isEmpty()) return@buildList
        add(line())
        add(line("In $site"))
        if (megabytes != null) add(line("The live version is about $megabytes MB to download."))
        if (noVideos.isNotEmpty()) {
            add(line())
            add(line(title("No new videos"), ", because ${noVideos.first()}. To get them:"))
            noVideos.drop(1).forEach { add(line("  ", name(it))) }
            add(line("Then run the same command again."))
            if (oldVideos) add(line("Videos from an earlier export were kept, so they can look different from the new stills."))
        }
        // Only for who asked. Nobody misses what they didn't want.
        val asked = placed.filter { it.live || it.notLive?.chosen == true }
        for ((why, demos) in asked.filter { !it.live }.groupBy { it.notLive!!.reason }) {
            add(line())
            val lines = inPlainWords(why).lines()
            add(line(title("Not live"), "${if (demos.size == asked.size) "" else ", ${demos.joinToString { it.name }}"}: ${lines.first()}"))
            lines.drop(1).forEach { add(line(it)) }
        }
        if (howLive.isNotEmpty()) {
            add(line())
            add(line(howLive))
        }
        add(line())
        add(line(title("Next")))
        if (talk == null) {
            add(line("  This folder is not a talk. Name the folder that has the talk.md after --to,"))
            add(line("  or put the demos in its artifacts folder."))
        } else {
            add(line("  On a slide in talk.md:   ", name(":: demo ${placed.first().name}")))
            add(line("  To see the talk:         ", name("ski present ${quoted(talk.path)}")))
        }
    }

    /** What went wrong, or an empty text. This is the message of the error, so it has no colours. */
    fun wrong(): String {
        if (failed.isEmpty() && problems.isEmpty()) return ""
        val head = when {
            failed.isEmpty() -> if (placed.isEmpty()) "Nothing was exported." else "Not everything was exported."
            placed.isEmpty() -> "Nothing was exported. ${many(failed.size)} could not be drawn."
            else -> "${many(failed.size)} could not be drawn. The others are ready."
        }
        return (listOf(head) + problems.map { "\n$it" } + failed.map { one ->
            "\n${one.name}, ${one.where}\n${one.why.prependIndent("  ")}\n  The whole error: ${one.trace}"
        }).joinToString("\n")
    }

    private fun many(count: Int) = if (count == 1) "1 demo" else "$count demos"
    private fun quoted(path: String) = if (Regex("[\\w./:\\\\~-]+").matches(path)) path else "\"$path\""

    /** The editor has the short words too, so those stay as they are in the files. */
    private fun inPlainWords(why: String) = if (why == ANDROID_ONLY) "This module is only for Android, and a slide is a web page. The video and the still show the real component." else why

    companion object {
        const val ANDROID_ONLY = "Android-only project"
        const val NOT_CHOSEN = "Not chosen in the export"
        const val NOT_SHARED = "The marked composable is not in code that the web target shares. Move it to src/commonMain"
        const val NOT_FINISHED = "The live version was not finished"

        fun isTalk(folder: File) = File(folder, "talk.md").isFile || File(folder, "talk.json").isFile

        /** Reads what the renderer wrote down about the demos it could not draw. */
        fun failures(drawn: File): List<Failed> = File(drawn, "_failed").listFiles().orEmpty().filter { it.extension == "properties" }.sortedBy { it.name }.map { file ->
            val words = Properties().apply { file.inputStream().use(::load) }
            Failed(file.nameWithoutExtension, words.getProperty("where"), words.getProperty("why"), File(file.parentFile, "${file.nameWithoutExtension}.txt"))
        }

        fun placed(site: File, name: String): Placed? {
            val json = File(site, "$name/artifact.json").takeIf { it.isFile }?.readText() ?: return null
            return Placed(name, File(site, "$name/clip.mp4").isFile, Details.word(json, "live") != null, Details.size(json)[2] == true, Details.missing(json, "interactive"))
        }
    }
}
