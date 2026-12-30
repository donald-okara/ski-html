package ski.render

import ski.SkiChoice
import ski.SkiDemo
import ski.SkiTouch
import java.io.File
import java.lang.reflect.Method
import java.lang.reflect.Modifier
import java.util.zip.ZipFile

const val FPS = 30
const val PHONE_WIDTH = 412
const val PHONE_HEIGHT = 915

/** Room for a camera or an island in the status bar, and for the gesture bar, in dp. */
const val STATUS_BAR = 52
const val GESTURE_BAR = 24

/** Something the person has to change. It is shown without a stack trace. */
class Oops(message: String) : Exception(message)

/** A marked function. */
class Demo(val method: Method, val mark: SkiDemo) {
    val name get() = mark.name
    val width get() = mark.width.takeIf { it > 0 } ?: PHONE_WIDTH

    /** 0 when it is as tall as its content. */
    val height get() = mark.height.takeIf { it > 0 } ?: if (mark.fullScreen) PHONE_HEIGHT else 0
    val frames get() = Math.round(mark.seconds * FPS).toInt()
    val stillFrame get() = Math.round(mark.stillAt * FPS).toInt().coerceIn(0, frames - 1)

    /** Pixels for each dp: sharp at the size a slide shows it, and no bigger than needed. */
    val density: Float
        get() = if (mark.fullScreen) 2f else (1600f / maxOf(width, height, width / 2)).coerceIn(1.5f, 4f).let { Math.round(it * 4) / 4f }

    /** Touches move twice for each frame, as on a phone that draws 60 times a second. */
    val ticksPerFrame get() = 2
    val fingers by lazy { mark.touches.map { Finger(it, FPS * ticksPerFrame, density) } }

    /** How the plugin's own reading of the file calls it. */
    val function get() = "${method.declaringClass.name.substringBeforeLast('.', "")}.${method.name}".removePrefix(".")

    fun where() = "${method.name} in ${method.declaringClass.simpleName.removeSuffix("Kt")}.kt"

    /** Compose adds two parameters of its own. Private functions are fine. */
    fun call(composer: Any?) {
        try {
            method.isAccessible = true
            method.invoke(null, composer, 0)
        } catch (e: java.lang.reflect.InvocationTargetException) {
            throw e.targetException
        }
    }
}

fun SkiChoice.or(module: Boolean) = if (this == SkiChoice.AsModule) module else this == SkiChoice.Yes

/** The marked functions in the module's own classes. */
fun findDemos(classes: List<File>): List<Demo> {
    val sign = "Lski/SkiDemo;"
    val hits = mutableListOf<String>()
    fun look(path: String, bytes: () -> ByteArray) {
        if (path.endsWith(".class") && sign in String(bytes(), Charsets.ISO_8859_1)) hits += path.removeSuffix(".class").replace(File.separatorChar, '.').replace('/', '.')
    }
    for (place in classes) when {
        place.isDirectory -> place.walkTopDown().filter { it.isFile }.forEach { look(it.relativeTo(place).path) { it.readBytes() } }
        place.isFile -> ZipFile(place).use { zip -> zip.entries().asSequence().forEach { entry -> look(entry.name) { zip.getInputStream(entry).readBytes() } } }
    }
    val loader = SkiDemo::class.java.classLoader
    val all = hits.distinct().flatMap { Class.forName(it, false, loader).declaredMethods.toList() }
        .mapNotNull { method -> method.getAnnotation(SkiDemo::class.java)?.let { Demo(method, it) } }
        .sortedBy { it.name }
    if (all.isEmpty()) throw Oops("There is no @SkiDemo in this module. Put one on a composable next to a preview, and see that it is in the main code, not in tests.")
    val problems = all.flatMap(::problemsWith) +
        all.groupBy { it.name }.filter { it.value.size > 1 }.map { (name, twice) -> "Two demos are called \"$name\": ${twice.joinToString(" and ") { it.where() }}. Give one another name." }
    if (problems.isNotEmpty()) throw Oops(problems.joinToString("\n"))
    return all
}

fun List<Demo>.only(name: String?) = if (name == null) this else filter { it.name == name }.ifEmpty { throw Oops("There is no demo called \"$name\" in this module. It has: ${joinToString { it.name }}.") }

private fun problemsWith(demo: Demo): List<String> {
    val (method, mark) = demo.method to demo.mark
    val types = method.parameterTypes
    val composable = types.any { it.name == "androidx.compose.runtime.Composer" }
    fun touch(it: SkiTouch) = "The touch at ${it.at} seconds"
    return listOfNotNull(
        "has a name with other characters than small letters, digits and dashes: \"${mark.name}\"".takeIf { !Regex("[a-z0-9]+(-[a-z0-9]+)*").matches(mark.name) },
        "has no title".takeIf { mark.title.isBlank() },
        "has no alt text. Say in one sentence what the still shows".takeIf { mark.alt.isBlank() },
        "isn't a composable. Add @Composable".takeIf { !composable },
        "has parameters. Write a small function without any, and give it made-up data inside".takeIf { composable && types.size > 2 },
        "is inside a class or an object. Move it to the top level of the file".takeIf { composable && types.size <= 2 && !Modifier.isStatic(method.modifiers) },
        "has a video of ${mark.seconds} seconds. It can be from 0.1 to 60".takeIf { mark.seconds !in 0.1..60.0 },
        "takes its still at ${mark.stillAt} seconds, but the video lasts ${mark.seconds}".takeIf { mark.stillAt < 0 || mark.stillAt > mark.seconds },
        "is ${mark.width} x ${mark.height} dp. Each can be from 0 to 2000".takeIf { mark.width !in 0..2000 || mark.height !in 0..2000 },
    ).map { "@SkiDemo on ${demo.where()} $it." } + mark.touches.flatMap {
        listOfNotNull(
            "needs a tag or a text, and not both".takeIf { _ -> it.tag.isEmpty() == it.text.isEmpty() },
            "starts after the video ends, at ${mark.seconds}".takeIf { _ -> it.at < 0 || it.at >= mark.seconds },
            "has a path with ${it.path.size} numbers. It needs pairs: across, down".takeIf { _ -> it.path.size % 2 != 0 || it.path.size == 2 },
            "lasts ${it.lasts} seconds. Write more than 0".takeIf { _ -> it.lasts <= 0 },
        ).map { problem -> "${touch(it)} in @SkiDemo on ${demo.where()} $problem." }
    }
}
