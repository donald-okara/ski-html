package ski.render

import androidx.compose.runtime.Composable
import androidx.compose.runtime.currentComposer
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.semantics.SemanticsNode
import androidx.compose.ui.semantics.SemanticsOwner
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getAllSemanticsNodes
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.unit.Constraints
import ski.SkiTouch

/** Lays the demo out. With [exact] it fills the whole picture, so its background does too. Otherwise it takes the room it needs, up to a phone's. */
@Composable
fun Room(demo: Demo, exact: Boolean, content: @Composable () -> Unit) = Layout(content) { measurables, constraints ->
    val width = demo.width.dpToPixels(demo.density)
    val height = (demo.height.takeIf { it > 0 } ?: PHONE_HEIGHT).dpToPixels(demo.density)
    val room = if (exact) Constraints.fixed(constraints.maxWidth, constraints.maxHeight) else Constraints(
        // With a height, something is meant to open over it, and that needs the whole width too.
        minWidth = if (demo.mark.width > 0 || demo.mark.height > 0 || demo.mark.fullScreen) width else 0, maxWidth = width,
        minHeight = if (demo.height > 0) height else 0, maxHeight = height,
    )
    val placed = measurables.map { it.measure(room) }
    layout(placed.maxOfOrNull { it.width } ?: 0, placed.maxOfOrNull { it.height } ?: 0) { placed.forEach { it.place(0, 0) } }
}

@Composable
fun Marked(demo: Demo) = demo.call(currentComposer)

fun Int.dpToPixels(density: Float) = Math.round(this * density)

/** The size in whole dp that holds [width] x [height] pixels. A video needs even sizes, so its pixels are cut from this. */
fun sizeOf(demo: Demo, width: Int, height: Int): Size {
    if (width <= 0 || height <= 0) throw Oops("It is empty: nothing in it takes any room. Set width and height, or see that its data is there from the start.")
    return Size(Math.ceil(width / demo.density - 0.01).toInt(), Math.ceil(height / demo.density - 0.01).toInt())
}

fun even(pixels: Int) = (pixels + 1) / 2 * 2

/** The thing to touch, and which of [owners] it is in. */
fun findTouched(owners: List<SemanticsOwner>, demo: Demo, touch: SkiTouch): Pair<Int, Area> {
    val nodes = owners.withIndex().reversed().flatMap { (i, owner) -> owner.getAllSemanticsNodes(mergingEnabled = false).map { i to it } }
    fun words(node: SemanticsNode) = node.config.getOrNull(SemanticsProperties.Text).orEmpty().map { it.text } +
        node.config.getOrNull(SemanticsProperties.ContentDescription).orEmpty() + listOfNotNull(node.config.getOrNull(SemanticsProperties.EditableText)?.text)
    val hit = nodes.firstOrNull { (_, node) ->
        val here = node.boundsInWindow
        here.width > 0 && here.height > 0 && if (touch.tag.isNotEmpty()) node.config.getOrNull(SemanticsProperties.TestTag) == touch.tag else touch.text in words(node)
    }
    if (hit == null) {
        val what = if (touch.tag.isNotEmpty()) "the tag \"${touch.tag}\"" else "the text \"${touch.text}\""
        val tags = nodes.mapNotNull { it.second.config.getOrNull(SemanticsProperties.TestTag) }.distinct()
        val texts = nodes.flatMap { words(it.second) }.distinct()
        throw Oops(
            "Its touch at ${touch.at} seconds looks for $what, and nothing on the screen has it at that moment.\n" +
                "    Tags there: ${tags.joinToString().ifEmpty { "none" }}\n    Texts there: ${texts.take(20).joinToString().ifEmpty { "none" }}",
        )
    }
    return hit.second.boundsInWindow.let { hit.first to Area(it.left, it.top, it.width, it.height) }
}
