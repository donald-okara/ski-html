package ski.artifacts

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.ExperimentalComposeUiApi
import androidx.compose.ui.ImageComposeScene
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.PointerEventType
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp
import androidx.compose.ui.use
import org.jetbrains.skia.EncodedImageFormat
import org.jetbrains.skia.Image
import java.io.File
import kotlin.math.roundToInt

private const val FPS = 30
private const val SCALE = 1.5f // 1280 dp becomes 1920 pixels
private const val PRESS_SECONDS = 0.1f
private const val MARK_SECONDS = 0.45f

/**
 * Draws each piece without a window, using its own clock, so every run gives the same frames:
 * `<out>/<name>/still.png`, `artifact.json`, and `frames/<name>/0000.png` onwards for the clip.
 */
fun main(args: Array<String>) {
    val out = File(args.first())
    artifacts.forEach { artifact ->
        val folder = out.resolve(artifact.name).apply { mkdirs() }
        val frames = out.resolve("frames/${artifact.name}").apply { deleteRecursively(); mkdirs() }
        render(artifact) { index, image ->
            val png = requireNotNull(image.encodeToData(EncodedImageFormat.PNG)).bytes
            frames.resolve("%04d.png".format(index)).writeBytes(png)
            if (index == (artifact.script.stillAt * FPS).roundToInt()) folder.resolve("still.png").writeBytes(png)
        }
        folder.resolve("artifact.json").writeText(details(artifact))
        println("${artifact.name}: ${frames.list()?.size} frames")
    }
}

@OptIn(ExperimentalComposeUiApi::class)
private fun render(artifact: Artifact, save: (Int, Image) -> Unit) {
    var clock by mutableFloatStateOf(0f)
    ImageComposeScene(
        width = (artifact.width * SCALE).roundToInt(),
        height = (artifact.height * SCALE).roundToInt(),
        density = Density(SCALE),
    ) {
        Box(Modifier.fillMaxSize()) {
            artifact.content()
            // A soft ring, so viewers can see where the tap was.
            Canvas(Modifier.fillMaxSize()) {
                artifact.script.taps.forEach { tap ->
                    val age = (clock - tap.atSeconds + 0.15f) / MARK_SECONDS
                    if (age in 0f..1f) {
                        drawCircle(Color.White.copy(alpha = 0.55f * (1 - age)), 14.dp.toPx() + 14.dp.toPx() * age, Offset(tap.x.dp.toPx(), tap.y.dp.toPx()))
                    }
                }
            }
        }
    }.use { scene ->
        val total = (artifact.script.seconds * FPS).roundToInt()
        val moments = artifact.script.taps.flatMap { tap ->
            val at = Offset(tap.x * SCALE, tap.y * SCALE)
            listOf(
                Triple((tap.atSeconds * FPS).roundToInt(), PointerEventType.Press, at),
                Triple(((tap.atSeconds + PRESS_SECONDS) * FPS).roundToInt(), PointerEventType.Release, at),
            )
        }.groupBy { it.first }

        for (index in 0 until total) {
            val seconds = index / FPS.toFloat()
            clock = seconds
            moments[index]?.forEach { (_, type, at) -> scene.sendPointerEvent(type, at, timeMillis = (seconds * 1000).toLong()) }
            val nanos = index * 1_000_000_000L / FPS
            // The first pass applies what changed; the second draws it.
            scene.render(nanos).close()
            scene.render(nanos).use { save(index, it) }
        }
    }
}

private fun details(artifact: Artifact) = buildString {
    fun text(value: String) = "\"" + value.replace("\\", "\\\\").replace("\"", "\\\"") + "\""
    appendLine("{")
    appendLine("  \"name\": ${text(artifact.name)},")
    appendLine("  \"title\": ${text(artifact.title)},")
    appendLine("  \"alt\": ${text(artifact.alt)},")
    appendLine("  \"width\": ${artifact.width},")
    appendLine("  \"height\": ${artifact.height}")
    appendLine("}")
}
