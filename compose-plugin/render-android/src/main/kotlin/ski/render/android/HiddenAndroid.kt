package ski.render.android

import android.graphics.drawable.RippleDrawable
import android.view.View
import android.view.ViewGroup
import ski.render.Oops

/**
 * The only place that uses something Android doesn't promise to keep.
 *
 * Android draws a ripple with the real clock of its drawing thread, so a video would show it at a random moment, or not
 * at all. A hidden switch moves it to the same clock as everything else.
 */
internal object HiddenAndroid {
    private val switch by lazy {
        try {
            RippleDrawable::class.java.getMethod("setForceSoftware", Boolean::class.javaPrimitiveType)
        } catch (e: ReflectiveOperationException) {
            throw Oops(
                "This version of Android no longer has the switch Ski uses to draw ripples at the right moment (RippleDrawable.setForceSoftware). " +
                    "It is a problem in the Ski plugin, not in your app. Look for a newer version of the plugin, or tell the makers: open an issue in the ski-html repository on GitHub",
            )
        }
    }

    fun rippleFollowsTheClock(view: View) {
        (view.background as? RippleDrawable)?.let { switch.invoke(it, true) }
        if (view is ViewGroup) for (i in 0 until view.childCount) rippleFollowsTheClock(view.getChildAt(i))
    }
}
