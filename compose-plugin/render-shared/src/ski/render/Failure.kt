package ski.render

import java.io.File
import java.util.Properties

/** Where a demo that could not be drawn leaves its reason. No demo can have this name. */
const val FAILED = "_failed"

/** Writes down why a demo could not be drawn: a few words for the person, and everything for who wants to look further. */
fun writeFailure(out: File, demo: Demo, e: Throwable) {
    val folder = File(out, FAILED).apply { mkdirs() }
    File(folder, "${demo.name}.txt").writeText("The demo \"${demo.name}\", ${demo.where()}\n\n${e.stackTraceToString()}")
    val words = Properties()
    words.setProperty("where", demo.where())
    words.setProperty("why", reasonFor(e, demo.method.declaringClass))
    File(folder, "${demo.name}.properties").outputStream().use { words.store(it, null) }
}

/** The reason in plain words if there is one, and always the first line of the real error, unless Ski made it. [near] is the class of the demo. */
fun reasonFor(e: Throwable, near: Class<*>): String {
    // Most of the time the one at the bottom is what happened, and the others only pass it on.
    val chain = generateSequence(e) { it.cause }.take(20).toList()
    chain.firstNotNullOfOrNull { it as? Oops }?.let { return it.message!! }
    val real = chain.last()
    val first = "$real".lineSequence().first().take(400)
    val plain = chain.reversed().firstNotNullOfOrNull(::inPlainWords)
    // The nearest line that the person wrote themselves.
    val own = near.name.substringBeforeLast('.', "").split('.').take(2).joinToString(".")
    val line = chain.reversed().firstNotNullOfOrNull { one -> one.stackTrace.firstOrNull { own.isNotEmpty() && (it.className == own || it.className.startsWith("$own.")) && it.fileName != null && it.lineNumber > 0 } }
    return listOfNotNull(plain, "The error: $first", line?.let { "It happened at ${it.fileName}, line ${it.lineNumber}" }).joinToString("\n")
}

private fun inPlainWords(e: Throwable): String? {
    val says = e.message.orEmpty()
    val type = e.javaClass.name
    return when {
        "ViewModelStoreOwner" in says || "HiltViewModel" in says || "ViewModelProvider" in says || "Cannot create an instance of class" in says -> "It asks for a view model, and there is none here. Pass plain values to the composable instead."
        "koin" in type || "KoinApplication" in says || "dagger" in type -> "It asks for something from dependency injection, which isn't running here. Pass plain values to the composable instead."
        Regex("CompositionLocal .*not present|No \\w+ provided|\\w+ not provided").containsMatchIn(says) -> "It needs something that your app puts around it. Put the same around it in the marked function."
        e is NotImplementedError -> "It has a TODO() that is not written yet."
        e is java.net.UnknownHostException || e is java.net.ConnectException || e is java.net.SocketTimeoutException -> "It uses the network. Give it made-up data instead."
        type == "android.content.res.Resources\$NotFoundException" || type.endsWith("MissingResourceException") -> "It asks for a picture, text or font that was not found."
        e is OutOfMemoryError -> "There was not enough memory to draw it. Make it smaller or shorter."
        e is StackOverflowError -> "Something in it calls itself without end."
        else -> null
    }
}
