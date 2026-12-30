package ski.render.android

import android.app.Activity
import android.app.Application
import android.content.ComponentName
import android.content.Context
import android.content.pm.ActivityInfo
import android.graphics.Bitmap
import android.graphics.Rect
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.view.Gravity
import android.view.InputDevice
import android.view.MotionEvent
import android.view.PixelCopy
import android.view.View
import android.view.Window
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.ui.platform.ViewRootForTest
import androidx.core.graphics.Insets
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import org.junit.Test
import org.junit.runner.JUnitCore
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import org.robolectric.shadows.ShadowChoreographer
import ski.render.Demo
import ski.render.FPS
import ski.render.Finger
import ski.render.GESTURE_BAR
import ski.render.Marked
import ski.render.Oops
import ski.render.Order
import ski.render.PHONE_HEIGHT
import ski.render.PHONE_WIDTH
import ski.render.Picture
import ski.render.Room
import ski.render.STATUS_BAR
import ski.render.Size
import ski.render.dpToPixels
import ski.render.even
import ski.render.export
import ski.render.findTouched
import ski.render.sizeOf
import java.time.Duration
import kotlin.system.exitProcess

/** Draws the demos of an Android module with Android's own drawing code, on this computer. No phone, no emulator. */
fun main() {
    val result = JUnitCore().run(SkiRender::class.java)
    result.failures.forEach { System.err.println(it.trace) }
    exitProcess(if (result.wasSuccessful()) 0 else 1)
}

/** Robolectric can only start inside a JUnit test, so this is one. It is never part of the app's own tests. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(application = Application::class, sdk = [36])
class SkiRender {
    @Test
    fun export() = export(Order.fromProperties(), { picture, file ->
        val bitmap = Bitmap.createBitmap(picture.pixels, picture.width, picture.height, Bitmap.Config.ARGB_8888)
        file.outputStream().use { bitmap.compress(Bitmap.CompressFormat.PNG, 100, it) }
    }, ::render)

    private fun render(demo: Demo, frame: (Int, Picture) -> Unit): Size {
        val needs = withPhone(demo, PHONE_WIDTH.coerceAtLeast(demo.width), maxOf(PHONE_HEIGHT, demo.height), exact = false) { phone ->
            phone.settle()
            phone.contentSize()
        }
        val size = sizeOf(demo, needs.width, needs.height)
        withPhone(demo, size.width, size.height, exact = true) { phone ->
            phone.settle()
            val started = SystemClock.uptimeMillis()
            val perSecond = FPS * demo.ticksPerFrame
            for (tick in 0..(demo.frames - 1) * demo.ticksPerFrame) {
                phone.goTo(started + tick * 1000L / perSecond)
                demo.fingers.forEach { finger -> finger.play(tick, phone::find, phone::touch) }
                if (tick % demo.ticksPerFrame == 0) frame(tick / demo.ticksPerFrame, phone.picture())
            }
        }
        return size
    }

    private fun <T> withPhone(demo: Demo, width: Int, height: Int, exact: Boolean, work: (Phone) -> T): T {
        val density = Math.round(demo.density * 160)
        RuntimeEnvironment.setQualifiers("en-rUS-w${width}dp-h${height}dp-${if (width > height) "land" else "port"}-${if (demo.mark.dark) "night" else "notnight"}-${density}dpi")
        // Otherwise Robolectric runs Android's own animations straight to their end, and moves the clock by itself.
        ShadowChoreographer.setPaused(true)
        ShadowChoreographer.setFrameDelay(Duration.ofMillis(TICK))
        val roots = mutableListOf<ViewRootForTest>()
        ViewRootForTest.onViewCreatedCallback = { roots += it }
        val context = RuntimeEnvironment.getApplication()
        shadowOf(context.packageManager).addActivityIfNotPresent(ComponentName(context, ComponentActivity::class.java))
        val controller = Robolectric.buildActivity(ComponentActivity::class.java)
        try {
            // A library module has no theme of an app, and Android then picks one with a title bar.
            controller.get().requestWindowFeature(Window.FEATURE_NO_TITLE)
            val activity = controller.setup().get()
            activity.enableEdgeToEdge()
            val phone = Phone(demo, activity, roots)
            if (demo.mark.fullScreen) phone.addBars()
            activity.setContent { Room(demo, exact) { Marked(demo) } }
            return work(phone)
        } finally {
            ViewRootForTest.onViewCreatedCallback = null
            controller.pause().stop().destroy()
            shadowOf(Looper.getMainLooper()).idleFor(Duration.ofMillis(TICK))
        }
    }
}

/** A phone draws 60 times a second. */
private const val TICK = 16L

private class Phone(private val demo: Demo, private val activity: Activity, private val roots: List<ViewRootForTest>) {
    private val looper = shadowOf(Looper.getMainLooper())
    private var downAt = 0L
    private var touched: View? = null

    /** Moves Android's clock, and with it Compose, `delay` and Android's own animations. */
    fun goTo(millis: Long) {
        val wait = millis - SystemClock.uptimeMillis()
        if (wait > 0) looper.idleFor(Duration.ofMillis(wait)) else looper.idle()
    }

    /** Pictures and fonts are read in the real world. The time of the demo moves a little until nothing changes any more, and starts after that. */
    fun settle() {
        var before = 0
        var same = 0
        for (round in 0 until 200) {
            // Compose only draws when its clock moves. Two ticks are enough for what has just arrived.
            if (round < 4) goTo(SystemClock.uptimeMillis() + TICK) else looper.idle()
            val now = picture().pixels.contentHashCode()
            same = if (now == before) same + 1 else 0
            before = now
            if (same >= 12) return
            Thread.sleep(25)
            if (same == 8) goTo(SystemClock.uptimeMillis() + TICK)
        }
    }

    fun contentSize(): Size {
        val content = activity.findViewById<android.view.ViewGroup>(android.R.id.content).getChildAt(0)
        val node = (content as android.view.ViewGroup).getChildAt(0).let { view -> roots.first { it.view === view } }.semanticsOwner.unmergedRootSemanticsNode
        val room = node.layoutInfo.let { it.width to it.height }
        return Size(room.first, room.second)
    }

    /** Every window on the screen, from the back to the front: the activity, then sheets, dialogs and menus. */
    private fun windows() = roots.filter { it.view.isAttachedToWindow }.map { it.view.rootView }.distinct()

    private fun placeOf(window: View): Pair<Int, Int> {
        val how = window.layoutParams as? WindowManager.LayoutParams ?: return 0 to 0
        if (window === activity.window.decorView) return 0 to 0
        val screen = Rect(0, 0, width, height)
        val spot = Rect()
        Gravity.apply(if (how.gravity == 0) Gravity.CENTER else how.gravity, window.width, window.height, screen, how.x, how.y, spot)
        return spot.left to spot.top
    }

    private val width get() = even(activity.resources.displayMetrics.widthPixels)
    private val height get() = even(activity.resources.displayMetrics.heightPixels)

    fun picture(): Picture {
        val paper = if (demo.mark.dark) 0x000000 else 0xFFFFFF
        val whole = Picture(width, height, IntArray(width * height) { 0xFF shl 24 or paper })
        for (window in windows()) {
            if (window.width == 0 || window.height == 0) continue
            val how = window.layoutParams as? WindowManager.LayoutParams
            if (how != null && window !== activity.window.decorView && how.flags and WindowManager.LayoutParams.FLAG_DIM_BEHIND != 0) whole.shade(how.dimAmount)
            val (left, top) = placeOf(window)
            whole.draw(copy(window), left, top)
        }
        return whole
    }

    private fun copy(window: View): Picture {
        HiddenAndroid.rippleFollowsTheClock(window)
        val request = PixelCopy.Request.Builder.ofWindow(window).setSourceRect(Rect(0, 0, window.width, window.height)).setDestinationBitmap(Bitmap.createBitmap(window.width, window.height, Bitmap.Config.ARGB_8888)).build()
        var result: PixelCopy.Result? = null
        PixelCopy.request(request, { it.run() }) { result = it }
        looper.idle()
        val done = result ?: throw Oops("Android did not answer when its screen was read.")
        if (done.status != PixelCopy.SUCCESS) throw Oops("Android could not read its own screen (PixelCopy says ${done.status}).")
        val bitmap = done.bitmap
        return Picture(bitmap.width, bitmap.height, IntArray(bitmap.width * bitmap.height).also { bitmap.getPixels(it, 0, bitmap.width, 0, 0, bitmap.width, bitmap.height) })
    }

    fun find(touch: ski.SkiTouch): ski.render.Area {
        val here = roots.filter { it.view.isAttachedToWindow }
        val (index, area) = findTouched(here.map { it.semanticsOwner }, demo, touch)
        val window = here[index].view.rootView
        touched = window
        val (left, top) = placeOf(window)
        return ski.render.Area(area.left + left, area.top + top, area.width, area.height)
    }

    fun touch(move: Finger.Move, at: ski.render.Spot) {
        val window = touched ?: return
        val now = SystemClock.uptimeMillis()
        if (move == Finger.Move.Down) downAt = now
        val action = when (move) {
            Finger.Move.Down -> MotionEvent.ACTION_DOWN
            Finger.Move.Drag -> MotionEvent.ACTION_MOVE
            Finger.Move.Up -> MotionEvent.ACTION_UP
        }
        val (left, top) = placeOf(window)
        val event = MotionEvent.obtain(downAt, now, action, at.x - left, at.y - top, 0)
        event.source = InputDevice.SOURCE_TOUCHSCREEN
        window.dispatchTouchEvent(event)
        event.recycle()
    }

    /** The bars of a phone with a camera in the screen, sent the way Android sends them, so the app moves its own content. */
    fun addBars() {
        val top = Insets.of(0, STATUS_BAR.dpToPixels(demo.density), 0, 0)
        val insets = WindowInsetsCompat.Builder()
            .setInsets(WindowInsetsCompat.Type.statusBars(), top)
            .setInsets(WindowInsetsCompat.Type.displayCutout(), top)
            .setInsets(WindowInsetsCompat.Type.navigationBars(), Insets.of(0, 0, 0, GESTURE_BAR.dpToPixels(demo.density)))
            .build()
        val content = activity.findViewById<View>(android.R.id.content)
        ViewCompat.setOnApplyWindowInsetsListener(content) { _, _ -> insets }
        ViewCompat.requestApplyInsets(content)
    }
}
