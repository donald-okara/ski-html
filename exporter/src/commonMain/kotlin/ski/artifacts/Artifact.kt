package ski.artifacts

import androidx.compose.runtime.Composable
import org.jetbrains.compose.resources.FontResource

/**
 * One Compose piece that a slide can show.
 *
 * @param name What a writer types after ":: demo". Lower case, with dashes.
 * @param width Width the piece is designed for, in dp. It is scaled to fit the slide, never re-laid out.
 * @param alt What the still shows, for people who can't see it.
 * @param fonts Loaded before the piece is shown, so text never jumps.
 * @param script What happens in the clip.
 */
class Artifact(
    val name: String,
    val title: String,
    val alt: String,
    val width: Int,
    val height: Int,
    val fonts: List<FontResource> = emptyList(),
    val script: Script = Script(seconds = 4f),
    val content: @Composable () -> Unit,
)

/** A tap at [atSeconds], at a point given in the piece's own dp. */
class Tap(val atSeconds: Float, val x: Float, val y: Float)

/** @param stillAt The moment used for the still. */
class Script(val seconds: Float, val stillAt: Float = 0f, val taps: List<Tap> = emptyList())
