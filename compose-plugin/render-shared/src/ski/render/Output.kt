package ski.render

import java.io.File
import java.util.concurrent.TimeUnit

/** What the Gradle task asks for. */
class Order(val out: File, val classes: List<File>, val only: String?, val ffmpeg: String?, val video: Boolean, val live: Boolean) {
    companion object {
        fun fromProperties() = Order(
            out = File(System.getProperty("ski.out")),
            classes = System.getProperty("ski.classes").split(File.pathSeparator).filter { it.isNotEmpty() }.map(::File),
            only = System.getProperty("ski.demo")?.ifEmpty { null },
            ffmpeg = System.getProperty("ski.ffmpeg")?.ifEmpty { null },
            video = System.getProperty("ski.video") != "false",
            live = System.getProperty("ski.live") == "true",
        )
    }
}

/** Draws one demo: calls `frame` with each picture in turn, and says how big it is in dp. */
fun interface Renderer {
    fun render(demo: Demo, frame: (Int, Picture) -> Unit): Size
}

class Size(val width: Int, val height: Int)

/**
 * Exports every demo of the order into `<out>/<name>/`. One that fails doesn't stop the others: its problem goes in
 * `<out>/_failed/`, and the rest of the export goes on. What is wrong before anything is drawn goes in `<out>/problems.txt`.
 */
fun export(order: Order, savePng: (Picture, File) -> Unit, renderer: Renderer) {
    order.out.deleteRecursively()
    order.out.mkdirs()
    val problems = File(order.out, "problems.txt")
    val demos = try {
        val all = findDemos(order.classes)
        // Of every demo, also the ones that aren't drawn now: the live version is one app for all of them.
        File(order.out, "_demos.txt").writeText(all.joinToString("") { "${it.name}\t${it.function}\t${it.mark.video.or(order.video)}\t${it.mark.live.or(order.live)}\n" })
        all.only(order.only)
    } catch (e: Oops) {
        return problems.writeText(e.message + "\n")
    }
    for (demo in demos) {
        val ffmpeg = order.ffmpeg?.takeIf { demo.mark.video.or(order.video) }
        val folder = File(order.out, demo.name).apply { mkdirs() }
        try {
            var clip: Clip? = null
            var light = 1.0
            val size = renderer.render(demo) { index, picture ->
                if (index == demo.stillFrame) {
                    savePng(picture, File(folder, "still.png"))
                    light = picture.lightAtTop(Math.round(STATUS_BAR * demo.density))
                }
                if (ffmpeg != null) {
                    // The still has no finger on it; the video does.
                    demo.fingers.forEach { it.mark(picture, index * demo.ticksPerFrame) }
                    (clip ?: Clip(ffmpeg, picture, File(folder, "clip.mp4")).also { clip = it }).add(picture)
                }
            }
            clip?.finish()
            File(folder, "artifact.json").writeText(details(demo, size, light))
            println("Ski: drew ${demo.name}, ${size.width} x ${size.height} dp")
        } catch (e: Throwable) {
            folder.deleteRecursively()
            writeFailure(order.out, demo, e)
            println("Ski: could not draw ${demo.name}")
        }
    }
}

private class Clip(ffmpeg: String, first: Picture, private val file: File) {
    private val log = File(file.parentFile, "ffmpeg.log")
    private val process = ProcessBuilder(
        ffmpeg, "-loglevel", "error", "-y",
        "-f", "rawvideo", "-pix_fmt", "bgra", "-s", "${first.width}x${first.height}", "-framerate", "$FPS", "-i", "-",
        // Without these, players guess the colours, and guess wrong.
        "-vf", "scale=out_color_matrix=bt709:out_range=tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
        "-c:v", "libx264", "-preset", "slow", "-crf", "18", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", file.path,
    ).redirectErrorStream(true).redirectOutput(log).start()

    fun add(picture: Picture) = try {
        process.outputStream.write(picture.bytes())
    } catch (e: java.io.IOException) {
        throw Oops(why())
    }

    fun finish() {
        process.outputStream.close()
        if (!process.waitFor(5, TimeUnit.MINUTES) || process.exitValue() != 0) throw Oops(why())
        log.delete()
    }

    private fun why() = "ffmpeg could not make the video: ${log.takeIf { it.isFile }?.readText()?.trim()?.ifEmpty { null } ?: "it stopped"}"
}

fun quote(value: String) = buildString {
    append('"')
    for (c in value) when {
        c == '"' || c == '\\' -> append('\\').append(c)
        c == '\n' -> append("\\n")
        c < ' ' -> append("\\u%04x".format(c.code))
        else -> append(c)
    }
    append('"')
}

private fun details(demo: Demo, size: Size, lightAtTop: Double) = buildString {
    appendLine("{")
    appendLine("  \"name\": ${quote(demo.name)},")
    appendLine("  \"title\": ${quote(demo.mark.title)},")
    appendLine("  \"alt\": ${quote(demo.mark.alt)},")
    appendLine("  \"width\": ${size.width},")
    append("  \"height\": ${size.height}")
    if (demo.mark.dark) append(",\n  \"dark\": true")
    if (demo.mark.fullScreen) {
        appendLine(",")
        appendLine("  \"fullScreen\": true,")
        appendLine("  \"insets\": { \"top\": $STATUS_BAR, \"bottom\": $GESTURE_BAR },")
        append("  \"statusBar\": \"${if (lightAtTop > 0.5) "dark" else "light"}\"")
    }
    appendLine()
    appendLine("}")
}
