package ski.gradle

import org.gradle.api.GradleException

/** A marked function, found in the text of a file. */
internal class Marked(val function: String, val name: String, val video: String? = null, val live: String? = null) {
    fun wantsVideo(module: Boolean) = choice(video, "video", module)
    fun wantsLive(module: Boolean) = choice(live, "live", module)

    /** The same words as the renderer has for it. */
    fun path(text: String) = "${Source.packageOf(text)}.${function.trim('`')}".removePrefix(".")

    private fun choice(says: String?, word: String, module: Boolean) = when (says) {
        null, "AsModule" -> module
        "Yes" -> true
        "No" -> false
        else -> throw GradleException("Ski can't read \"$word = $says\" in the marker of ${function.trim('`')}. Write $word = SkiChoice.Yes or $word = SkiChoice.No.")
    }
}

/**
 * The live version has to call private functions, and the web has no way to do that from outside. So it is built from a
 * copy of the file, with one more function at the end that anybody in the module can call. The project's own file stays as it is.
 */
internal object Source {
    /** Words of the file with comments and strings blanked out, so that brackets and names in them don't count. Same length. */
    fun bare(text: String): String {
        val out = StringBuilder(text)
        var i = 0
        fun blank(until: Int) { while (i < until && i < text.length) { if (text[i] != '\n') out[i] = ' '; i++ } }
        while (i < text.length) when {
            text.startsWith("//", i) -> blank(text.indexOf('\n', i).orEnd(text))
            text.startsWith("/*", i) -> {
                var depth = 0
                var end = i
                do {
                    if (text.startsWith("/*", end)) { depth++; end += 2 } else if (text.startsWith("*/", end)) { depth--; end += 2 } else end++
                } while (depth > 0 && end < text.length)
                blank(end)
            }
            text.startsWith("\"\"\"", i) -> blank((text.indexOf("\"\"\"", i + 3).takeIf { it >= 0 }?.plus(3)).let { it ?: text.length })
            text[i] == '"' || text[i] == '\'' -> {
                val quote = text[i]
                var end = i + 1
                while (end < text.length && text[end] != quote && text[end] != '\n') end += if (text[end] == '\\') 2 else 1
                blank(end + 1)
            }
            else -> i++
        }
        return out.toString()
    }

    private fun Int.orEnd(text: String) = if (this < 0) text.length else this

    fun packageOf(text: String) = Regex("(?m)^\\s*package\\s+([\\w.`]+)").find(bare(text))?.groupValues?.get(1).orEmpty()

    fun marked(text: String): List<Marked> {
        val bare = bare(text)
        return Regex("@(?:ski\\s*\\.\\s*)?SkiDemo\\s*\\(").findAll(bare).mapNotNull { hit ->
            val open = hit.range.last
            val close = closing(bare, open) ?: return@mapNotNull null
            val function = Regex("\\bfun\\s+(`[^`\n]+`|\\w+)\\s*\\(").find(bare, close)?.groupValues?.get(1) ?: return@mapNotNull null
            val name = argument(text, bare, open + 1, close, "name", 0) ?: return@mapNotNull null
            Marked(function, name, choiceIn(text, bare, open + 1, close, "video", 10), choiceIn(text, bare, open + 1, close, "live", 11))
        }.toList()
    }

    private fun closing(bare: String, open: Int): Int? {
        var depth = 0
        for (i in open until bare.length) {
            if (bare[i] in "([{") depth++
            if (bare[i] in ")]}" && --depth == 0) return i
        }
        return null
    }

    /** Yes, No or AsModule, also when it was imported by itself or under another name. */
    private fun choiceIn(text: String, bare: String, from: Int, until: Int, word: String, place: Int): String? {
        val written = argument(text, bare, from, until, word, place)?.replace(Regex("\\s"), "") ?: return null
        val last = written.substringAfterLast('.')
        return Regex("(?m)^\\s*import\\s+ski\\.SkiChoice\\.(\\w+)\\s+as\\s+${Regex.escape(last)}\\s*;?\\s*$").find(bare)?.groupValues?.get(1) ?: last
    }

    /** What is written for [word] in a marker, or in its [place] when no words are used. For a name that is a text, or the name of a constant. */
    private fun argument(text: String, bare: String, from: Int, until: Int, word: String, place: Int): String? {
        val starts = mutableListOf(from)
        var depth = 0
        for (i in from until until) {
            if (bare[i] in "([{") depth++
            if (bare[i] in ")]}") depth--
            if (bare[i] == ',' && depth == 0) starts += i + 1
        }
        val parts = starts.mapIndexed { i, start -> start until (starts.getOrNull(i + 1)?.minus(1) ?: until) }
        for (part in parts) {
            val named = Regex("^\\s*$word\\s*=").find(bare.substring(part)) ?: continue
            return withoutComments(text, bare, part.first + named.value.length..part.last)
        }
        return parts.getOrNull(place)?.takeIf { '=' !in bare.substring(it) }?.let { withoutComments(text, bare, it) }
    }

    private fun withoutComments(text: String, bare: String, range: IntRange): String? {
        val words = text.substring(range).trim()
        return (Regex("^\"(?:[^\"\\\\\n]|\\\\.)*\"").find(words)?.value ?: bare.substring(range).trim()).ifEmpty { null }
    }

    private fun safe(function: String) = function.replace(Regex("\\W"), "_")

    /** The file with its marked functions opened up. Only [demos] can be called from outside, and a `main` that would take the place of ours gets another name. */
    fun open(text: String, demos: List<Marked> = marked(text)): String = buildString {
        append(renameMain(text)).append('\n')
        for (it in demos) {
            append("\n").append("@androidx.compose.runtime.Composable internal fun skiDemo_${safe(it.function)}() { ${it.function}() }")
            append("\ninternal val skiName_${safe(it.function)}: String get() = ${it.name}\n")
        }
    }

    private val MAIN = Regex("(?m)^((?:(?:public|suspend|actual)\\s+)*fun\\s+)main(?=\\s*\\()")

    fun hasMain(text: String) = MAIN.containsMatchIn(bare(text))

    fun renameMain(text: String): String {
        val out = StringBuilder(text)
        for (hit in MAIN.findAll(bare(text)).toList().reversed()) out.insert(hit.range.last + 1, "BeforeSki")
        return out.toString()
    }

    /** The page's `main`, for the demos of these files. */
    fun main(template: String, files: List<Pair<String, List<Marked>>>): String = template.replace("//DEMOS", files.flatMap { (text, demos) ->
        val home = packageOf(text).let { if (it.isEmpty()) "" else "$it." }
        demos.map { "        ${home}skiName_${safe(it.function)} -> ${home}skiDemo_${safe(it.function)}()" }
    }.joinToString("\n"))
}
