package ski.render

import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.abs
import kotlin.math.hypot

/** One frame, as ARGB numbers. The order of the bytes is only decided when it is written, so red and blue can't swap. */
class Picture(val width: Int, val height: Int, val pixels: IntArray) {
    /** Blue, green, red, alpha: what ffmpeg calls bgra. */
    fun bytes(): ByteArray {
        val bytes = ByteBuffer.allocate(pixels.size * 4).order(ByteOrder.LITTLE_ENDIAN)
        bytes.asIntBuffer().put(pixels)
        return bytes.array()
    }

    /** What is behind a see-through part. A video can't be see-through. */
    fun on(rgb: Int): Picture {
        for (i in pixels.indices) {
            val alpha = pixels[i] ushr 24
            if (alpha != 255) pixels[i] = blend(rgb, pixels[i], alpha / 255f)
        }
        return this
    }

    /** Draws [other] over this one, with its top left corner at ([left], [top]). */
    fun draw(other: Picture, left: Int, top: Int) {
        for (y in 0 until other.height) for (x in 0 until other.width) {
            if (x + left !in 0 until width || y + top !in 0 until height) continue
            val over = other.pixels[y * other.width + x]
            val at = (y + top) * width + x + left
            if (over ushr 24 != 0) pixels[at] = blend(pixels[at], over, (over ushr 24) / 255f)
        }
    }

    fun shade(amount: Float) {
        for (i in pixels.indices) pixels[i] = blend(pixels[i], 0, amount)
    }

    fun circle(x: Float, y: Float, radius: Float, rgb: Int, alpha: Float) = paint(x, y, radius, rgb) { alpha * (radius - it + 0.5f).coerceIn(0f, 1f) }

    fun ring(x: Float, y: Float, radius: Float, thick: Float, rgb: Int, alpha: Float) = paint(x, y, radius + thick, rgb) { alpha * (thick / 2 - abs(it - radius) + 0.5f).coerceIn(0f, 1f) }

    private inline fun paint(x: Float, y: Float, reach: Float, rgb: Int, cover: (Float) -> Float) {
        for (row in (y - reach - 1).toInt().coerceAtLeast(0)..(y + reach + 1).toInt().coerceAtMost(height - 1))
            for (column in (x - reach - 1).toInt().coerceAtLeast(0)..(x + reach + 1).toInt().coerceAtMost(width - 1)) {
                val amount = cover(hypot(column + 0.5f - x, row + 0.5f - y))
                if (amount > 0f) pixels[row * width + column] = blend(pixels[row * width + column], rgb, amount)
            }
    }

    /** How light the top [rows] are, from 0 to 1. A phone's clock is dark on a light screen. */
    fun lightAtTop(rows: Int): Double {
        val count = width * rows.coerceIn(1, height)
        return (0 until count).sumOf { val p = pixels[it]; 0.2126 * (p shr 16 and 255) + 0.7152 * (p shr 8 and 255) + 0.0722 * (p and 255) } / count / 255
    }

    private fun blend(under: Int, over: Int, amount: Float): Int {
        fun part(shift: Int): Int {
            val u = under shr shift and 255
            return Math.round(u + ((over shr shift and 255) - u) * amount) shl shift
        }
        return 255 shl 24 or part(16) or part(8) or part(0)
    }
}
