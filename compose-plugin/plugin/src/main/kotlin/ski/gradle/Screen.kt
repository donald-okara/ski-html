package ski.gradle

import org.gradle.StartParameter
import org.gradle.api.logging.LogLevel
import org.gradle.api.logging.Logger
import org.gradle.api.logging.configuration.ConsoleOutput
import org.gradle.api.model.ObjectFactory
import org.gradle.internal.logging.text.StyledTextOutput
import org.gradle.internal.logging.text.StyledTextOutputFactory
import javax.inject.Inject

/** Words, and what they are. How each looks is up to the place that shows them. */
internal class Words(val text: String, val kind: Kind = Kind.Plain)
internal enum class Kind { Plain, Title, Name, Good }
internal typealias Line = List<Words>

internal fun line(vararg words: Any): Line = words.map { it as? Words ?: Words(it.toString()) }
internal fun title(text: String) = Words(text, Kind.Title)
internal fun name(text: String) = Words(text, Kind.Name)
internal fun good(text: String) = Words(text, Kind.Good)
internal fun Line.plain() = joinToString("") { it.text }

/**
 * Gradle runs a build in a helper process, and only the program in front of the person knows if it writes to a
 * terminal, to a file or to the editor. So colours go as Gradle's own styles, and that program leaves them out where
 * they don't belong. For the picture there is no such way, so it only shows when somebody asked for a rich console.
 */
internal class Screen(objects: ObjectFactory, private val logger: Logger) {
    /** Not a public part of Gradle. Without it the words are the same, without colours. */
    private val styles: StyledTextOutput? = try {
        objects.newInstance(Styles::class.java).factory.create("ski", LogLevel.LIFECYCLE)
    } catch (e: Exception) {
        null
    } catch (e: LinkageError) {
        null
    }

    /** What was asked for with --console in this run. The task can't be told, because Gradle would remember it for the next run. */
    private val console: ConsoleOutput = try {
        objects.newInstance(Start::class.java).start.consoleOutput
    } catch (e: Exception) {
        ConsoleOutput.Plain
    } catch (e: LinkageError) {
        ConsoleOutput.Plain
    }

    fun say(lines: List<Line>) {
        if (!logger.isLifecycleEnabled) return
        try {
            styles!!.let { out -> lines.forEach { line -> line.forEach { out.style(STYLES.getValue(it.kind)).text(it.text) }; out.style(StyledTextOutput.Style.Normal).println() } }
        } catch (e: Exception) {
            logger.lifecycle(lines.joinToString("\n") { it.plain() })
        } catch (e: LinkageError) {
            logger.lifecycle(lines.joinToString("\n") { it.plain() })
        }
    }

    /** Sunguch with [beside] next to it, and [below] under both. Or only the words. */
    fun celebrate(beside: List<Line>, below: List<Line>) {
        val picture = if (Sunguch.fits(console, System.getenv(), beside)) Sunguch.lines(System.getenv("COLORTERM")) else null
        say((if (picture == null) beside else Sunguch.beside(picture, beside)) + below)
    }

    internal abstract class Styles {
        @get:Inject abstract val factory: StyledTextOutputFactory
    }

    internal abstract class Start {
        @get:Inject abstract val start: StartParameter
    }

    private companion object {
        val STYLES by lazy {
            mapOf(
                Kind.Plain to StyledTextOutput.Style.Normal, Kind.Title to StyledTextOutput.Style.Header, Kind.Name to StyledTextOutput.Style.Identifier,
                // Not the bold one: many terminals make that so light that it can't be read on white.
                Kind.Good to StyledTextOutput.Style.Success,
            )
        }
    }
}

/** The hare of Ski, in the same dots as the ski command. */
internal object Sunguch {
    private const val GAP = 4
    private const val WIDTH = 80
    private val COLOUR = Regex("#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})")
    private val ESCAPE = Regex("\u001b\\[[0-9;]*m")

    fun fits(console: ConsoleOutput, env: Map<String, String>, beside: List<Line>, windows: Boolean = System.getProperty("os.name").startsWith("Windows")): Boolean {
        val asked = console != ConsoleOutput.Auto && console != ConsoleOutput.Plain
        val refused = !env["NO_COLOR"].isNullOrEmpty() || env["TERM"] == "dumb" || env["CI"].let { !it.isNullOrEmpty() && it != "0" && !it.equals("false", true) }
        val words = listOf("LC_ALL", "LC_CTYPE", "LANG").firstNotNullOfOrNull { env[it]?.ifEmpty { null } }
        val letters = if (windows) env["WT_SESSION"] != null || env["TERM_PROGRAM"] != null else env["TERM"] != "linux" && (words == null || Regex("utf-?8", RegexOption.IGNORE_CASE).containsMatchIn(words))
        val room = (env["COLUMNS"]?.toIntOrNull() ?: WIDTH) - lines(null).maxOf(::wide) - GAP
        return asked && !refused && letters && beside.all { it.plain().length <= room }
    }

    fun lines(colorTerm: String?): List<String> {
        val deep = colorTerm.equals("truecolor", true) || colorTerm.equals("24bit", true)
        val text = Sunguch::class.java.getResourceAsStream("/ski/sunguch.txt")!!.use { it.readBytes().toString(Charsets.UTF_8) }.replace("\r\n", "\n")
        return text.split("\n\n").map { it.trim().lines() }.first { it.first() == "celebrate" }.drop(1).map { row ->
            COLOUR.replace(row) { ink(it.groupValues.drop(1).map { part -> part.toInt(16) }, deep) }.replace('.', ' ') + "\u001b[0m"
        }
    }

    fun beside(picture: List<String>, words: List<Line>): List<Line> {
        val left = picture.maxOf(::wide) + GAP
        val rows = maxOf(picture.size, words.size)
        val (above, before) = (rows - picture.size) / 2 to (rows - words.size) / 2
        return List(rows) { at ->
            val dots = picture.getOrElse(at - above) { "" }
            val text = words.getOrElse(at - before) { emptyList() }
            if (text.isEmpty()) line(dots) else line(dots + " ".repeat(left - wide(dots))) + text
        }
    }

    fun wide(row: String) = ESCAPE.replace(row, "").length

    private fun ink(rgb: List<Int>, deep: Boolean): String {
        if (deep) return "\u001b[38;2;${rgb.joinToString(";")}m"
        val (r, g, b) = rgb.map { if (it < 48) 0 else if (it < 115) 1 else (it - 35) / 40 }
        return "\u001b[38;5;${16 + 36 * r + 6 * g + b}m"
    }
}
