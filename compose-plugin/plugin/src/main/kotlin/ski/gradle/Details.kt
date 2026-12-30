package ski.gradle

import groovy.json.JsonOutput
import groovy.json.JsonSlurper

/** Why a demo has no video or no live version. [chosen] tells what somebody wanted and didn't get from what nobody asked for. */
internal class Missing(val reason: String, val chosen: Boolean)

/** Reads and writes the small JSON files of an export. */
internal object Details {
    /** Finishes an artifact.json, or corrects one: which project it is from, and if there is a video and a live version. */
    fun finish(json: String, from: String, noVideo: Missing?, notLive: Missing?): String {
        val own = json.trimEnd().removeSuffix("}").lines().filter { it.isNotBlank() && !Regex("^ {2}\"(from|video|interactive|live)\":.*").matches(it) }.joinToString("\n").trimEnd().removeSuffix(",")
        val live = if (notLive == null) ",\n  \"live\": ${quote("_live/$from")}" else ""
        return "$own,\n  \"from\": ${quote(from)},\n  \"video\": ${there(noVideo)},\n  \"interactive\": ${there(notLive)}$live\n}\n"
    }

    private fun there(missing: Missing?) = if (missing == null) "{ \"available\": true }" else "{ \"available\": false, \"chosen\": ${missing.chosen}, \"reason\": ${quote(missing.reason)} }"

    /** Why there is no "video" or "interactive", or null when there is one. */
    fun missing(json: String, key: String): Missing? = (read(json)[key] as? Map<*, *>)?.takeIf { it["available"] == false }?.let { Missing(it["reason"]?.toString().orEmpty(), it["chosen"] != false) }

    private fun quote(text: String) = JsonOutput.toJson(text)
    private fun read(json: String) = runCatching { JsonSlurper().parseText(json) as? Map<*, *> }.getOrNull().orEmpty()

    fun word(json: String, key: String) = read(json)[key] as? String

    fun number(json: String, key: String) = (read(json)[key] as? Number)?.toString()

    /** Width and height in dp. */
    fun size(json: String) = read(json).let { listOf(it["width"] as Number, it["height"] as Number, it["fullScreen"] == true, it["dark"] == true) }

    fun sizes(json: String): Map<String, List<Any>> = read(json).entries.mapNotNull { (name, it) ->
        (it as? Map<*, *>)?.let { size -> name.toString() to listOf(size["width"]!!, size["height"]!!, size["fullScreen"] == true, size["dark"] == true) }
    }.toMap()

    fun write(sizes: Map<String, List<Any>>) = sizes.toSortedMap().entries.joinToString(",\n", "{\n", "\n}\n") { (name, it) ->
        "  ${quote(name)}: { \"width\": ${it[0]}, \"height\": ${it[1]}, \"fullScreen\": ${it[2]}, \"dark\": ${it[3]} }"
    }
}
