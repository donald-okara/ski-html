package ski.render

import ski.SkiTouch

class Spot(val x: Float, val y: Float)

/** Where the thing to touch is, in pixels. */
class Area(val left: Float, val top: Float, val width: Float, val height: Float)

/** Plays one touch, one event for each tick, as a phone sends them. */
class Finger(private val touch: SkiTouch, private val ticksPerSecond: Int, private val density: Float) {
    enum class Move { Down, Drag, Up }

    private val start = Math.round(touch.at * ticksPerSecond).toInt()
    private val ticks = Math.round(touch.lasts * ticksPerSecond).toInt().coerceAtLeast(2)
    private val points = touch.path.toList().chunked(2) { Spot(it[0].toFloat(), it[1].toFloat()) }.ifEmpty { listOf(Spot(0.5f, 0.5f)) }
    private var area = Area(0f, 0f, 0f, 0f)
    private var last = Spot(0f, 0f)

    /** [find] is asked once, when the finger comes down. */
    fun play(tick: Int, find: (SkiTouch) -> Area, send: (Move, Spot) -> Unit) {
        val age = tick - start
        if (age !in 0..ticks) return
        if (age == 0) {
            area = find(touch)
            at(0f)
            return send(Move.Down, last)
        }
        if (age == ticks) {
            at(1f)
            return send(Move.Up, last)
        }
        if (points.size > 1) {
            at(age / ticks.toFloat())
            send(Move.Drag, last)
        }
    }

    private fun at(progress: Float) {
        val spot = along(progress)
        last = Spot(area.left + spot.x * area.width, area.top + spot.y * area.height)
    }

    /** A smooth curve through the points. */
    private fun along(progress: Float): Spot {
        if (points.size == 1) return points[0]
        val spot = progress.coerceIn(0f, 1f) * (points.size - 1)
        val i = spot.toInt().coerceAtMost(points.size - 2)
        val t = spot - i
        fun p(index: Int) = points[index.coerceIn(points.indices)]
        fun mix(axis: (Spot) -> Float): Float {
            val a = axis(p(i - 1)); val b = axis(p(i)); val c = axis(p(i + 1)); val d = axis(p(i + 2))
            return 0.5f * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t)
        }
        return Spot(mix { it.x }, mix { it.y })
    }

    /** Draws a soft mark where the finger is, that fades after it leaves. It shows on light and on dark. */
    fun mark(picture: Picture, tick: Int) {
        val gone = (tick - start - ticks) / (ticksPerSecond / 3f)
        if (tick < start || gone >= 1f) return
        val fade = 1f - gone.coerceAtLeast(0f)
        val radius = (13f + 8f * (1 - fade)) * density
        picture.circle(last.x, last.y, radius, 0x202020, 0.32f * fade)
        picture.ring(last.x, last.y, radius, 1.5f * density, 0xFFFFFF, 0.75f * fade)
    }
}
