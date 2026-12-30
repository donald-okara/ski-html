@file:OptIn(ExperimentalComposeUiApi::class, InternalComposeUiApi::class, ExperimentalCoroutinesApi::class)

package ski.render.desktop

import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.ExperimentalComposeUiApi
import androidx.compose.ui.ImageComposeScene
import androidx.compose.ui.InternalComposeUiApi
import androidx.compose.ui.LocalSystemTheme
import androidx.compose.ui.SystemTheme
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.input.InputModeManager
import androidx.compose.ui.input.pointer.PointerEventType
import androidx.compose.ui.input.pointer.PointerType
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.platform.LocalPlatformWindowInsets
import androidx.compose.ui.platform.PlatformInsets
import androidx.compose.ui.platform.PlatformWindowInsets
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.IntSize
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.TestCoroutineScheduler
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.setMain
import org.jetbrains.skia.Bitmap
import org.jetbrains.skia.ColorAlphaType
import org.jetbrains.skia.ColorType
import org.jetbrains.skia.Image
import org.jetbrains.skia.ImageInfo
import ski.render.Demo
import ski.render.FPS
import ski.render.Finger
import ski.render.GESTURE_BAR
import ski.render.Marked
import ski.render.Order
import ski.render.Picture
import ski.render.Room
import ski.render.STATUS_BAR
import ski.render.Size
import ski.render.dpToPixels
import ski.render.even
import ski.render.export
import ski.render.findTouched
import ski.render.sizeOf
import java.awt.image.BufferedImage
import java.nio.ByteBuffer
import java.nio.ByteOrder
import javax.imageio.ImageIO
import kotlin.system.exitProcess

/** Draws the demos of a multiplatform module, without a window. */
fun main() {
    export(Order.fromProperties(), { picture, file ->
        val image = BufferedImage(picture.width, picture.height, BufferedImage.TYPE_INT_RGB)
        image.setRGB(0, 0, picture.width, picture.height, picture.pixels, 0, picture.width)
        ImageIO.write(image, "png", file)
    }, ::render)
    // A library may have left a thread running.
    exitProcess(0)
}

private fun render(demo: Demo, frame: (Int, Picture) -> Unit): Size {
    val roomy = IntSize(2000.dpToPixels(demo.density), 2000.dpToPixels(demo.density))
    val needs = withScene(demo, roomy, exact = false) { scene, _ ->
        settle(scene)
        scene.calculateContentSize()
    }
    val size = sizeOf(demo, needs.width, needs.height)
    withScene(demo, IntSize(even(size.width.dpToPixels(demo.density)), even(size.height.dpToPixels(demo.density))), exact = true) { scene, clock ->
        settle(scene)
        val perSecond = FPS * demo.ticksPerFrame
        for (tick in 0..(demo.frames - 1) * demo.ticksPerFrame) {
            val millis = tick * 1000L / perSecond
            clock.advanceTimeBy(millis - clock.currentTime)
            clock.runCurrent()
            demo.fingers.forEach { finger ->
                finger.play(tick, { findTouched(scene.semanticsOwners.toList(), demo, it).second }) { move, at ->
                    val type = when (move) {
                        Finger.Move.Down -> PointerEventType.Press
                        Finger.Move.Drag -> PointerEventType.Move
                        Finger.Move.Up -> PointerEventType.Release
                    }
                    scene.sendPointerEvent(type, Offset(at.x, at.y), timeMillis = millis, type = PointerType.Touch)
                }
            }
            val image = scene.render(tick * 1_000_000_000L / perSecond)
            image.use { if (tick % demo.ticksPerFrame == 0) frame(tick / demo.ticksPerFrame, it.toPicture().on(paper(demo))) }
        }
    }
    return size
}

private fun paper(demo: Demo) = if (demo.mark.dark) 0x000000 else 0xFFFFFF

/** `delay` and animations both follow [TestCoroutineScheduler] and the time given to `render`, never the real clock. */
private fun <T> withScene(demo: Demo, size: IntSize, exact: Boolean, work: (ImageComposeScene, TestCoroutineScheduler) -> T): T {
    val clock = TestCoroutineScheduler()
    val dispatcher = UnconfinedTestDispatcher(clock)
    Dispatchers.setMain(dispatcher)
    val scene = ImageComposeScene(size.width, size.height, Density(demo.density), coroutineContext = dispatcher) { Phone(demo) { Room(demo, exact) { Marked(demo) } } }
    try {
        return work(scene, clock)
    } finally {
        scene.close()
        Dispatchers.resetMain()
    }
}

/** Pictures and fonts are read in the real world, so the time of the demo waits at 0 until nothing changes any more. */
private fun settle(scene: ImageComposeScene) {
    var before = 0
    var same = 0
    for (round in 0 until 200) {
        val now = scene.render(0).use { it.toPicture().pixels.contentHashCode() }
        same = if (now == before) same + 1 else 0
        before = now
        if (same >= 12) return
        Thread.sleep(25)
    }
}

private object Touch : InputModeManager {
    override val inputMode = InputMode.Touch
    override fun requestInputMode(inputMode: InputMode) = inputMode == InputMode.Touch
}

@Composable
private fun Phone(demo: Demo, content: @Composable () -> Unit) {
    val theme = if (demo.mark.dark) SystemTheme.Dark else SystemTheme.Light
    val insets = if (demo.mark.fullScreen) PhoneInsets(STATUS_BAR.dpToPixels(demo.density), GESTURE_BAR.dpToPixels(demo.density)) else PhoneInsets(0, 0)
    CompositionLocalProvider(LocalSystemTheme provides theme, LocalInputModeManager provides Touch, LocalPlatformWindowInsets provides insets, content = content)
}

private class Edges(override val top: Int = 0, override val bottom: Int = 0) : PlatformInsets {
    override val left = 0
    override val right = 0
}

private class PhoneInsets(status: Int, gesture: Int) : PlatformWindowInsets {
    override val statusBars = Edges(top = status)
    override val displayCutout = Edges(top = status)
    override val navigationBars = Edges(bottom = gesture)
    override val systemBars = Edges(status, gesture)
}

private fun Image.toPicture(): Picture {
    val info = ImageInfo(width, height, ColorType.BGRA_8888, ColorAlphaType.UNPREMUL)
    val bitmap = Bitmap()
    bitmap.allocPixels(info)
    check(readPixels(bitmap)) { "The picture could not be read" }
    val bytes = requireNotNull(bitmap.readPixels(info))
    bitmap.close()
    return Picture(width, height, IntArray(width * height).also { ByteBuffer.wrap(bytes).order(ByteOrder.LITTLE_ENDIAN).asIntBuffer().get(it) })
}
