package ski.gradle

import java.io.File

/**
 * Looks for ffmpeg. Only ever ask while a task runs: Gradle keeps what was found before that, and then an ffmpeg that
 * was installed, removed or moved since goes unseen.
 */
internal object Ffmpeg {
    private val windows = System.getProperty("os.name").startsWith("Windows")
    private val name = if (windows) "ffmpeg.exe" else "ffmpeg"

    /**
     * The editor and Gradle's helper process often have a shorter PATH than a terminal, so the usual places are looked at too.
     * One that the person [named] is the only one that counts.
     */
    fun find(named: String?, path: String? = System.getenv("PATH"), usual: List<String> = listOf("/opt/homebrew/bin", "/usr/local/bin", "/usr/bin")): String? {
        if (!named.isNullOrBlank() && File(named).name != named) return named.takeIf { File(it).canRun() }
        val wanted = if (named.isNullOrBlank()) name else named
        return (path.orEmpty().split(File.pathSeparator) + usual).filter { it.isNotBlank() }.map { File(it, wanted) }.firstOrNull { it.canRun() }?.path
    }

    /** From `ski { }`, or else from the terminal. */
    fun named(setting: String?) = setting?.ifBlank { null } ?: System.getenv("FFMPEG")?.ifBlank { null }

    private fun File.canRun() = isFile && canExecute()

    /** Why there is none, in one line. */
    fun missing(named: String?) = if (named == null) "ffmpeg is not on this computer" else "there is no ffmpeg at $named"

    fun howToGet(named: String?): List<String> = if (named != null) listOf("Correct the path in FFMPEG, or in ski { ffmpeg = \"...\" }.") else listOf(
        when {
            windows -> "winget install ffmpeg"
            System.getProperty("os.name").startsWith("Mac") -> "brew install ffmpeg"
            else -> "sudo apt install ffmpeg"
        },
    )
}
