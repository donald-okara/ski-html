package ski.gradle

import java.io.File
import java.nio.file.Files
import org.junit.Test
import org.junit.Assert.assertEquals

class JavaTest {
    @Test
    fun `finds the newest Java among classes, and skips what is not one`() {
        val folder = Files.createTempDirectory("ski").toFile()
        fun write(name: String, major: Int) = File(folder, name).writeBytes(byteArrayOf(-54, -2, -70, -66, 0, 0, 0, major.toByte()))
        write("A.class", 61)
        write("B.class", 69)
        File(folder, "a.txt").writeText("not a class, but long enough")
        File(folder, "Empty.class").writeBytes(ByteArray(0))
        assertEquals(25, newestJava(listOf(folder, File(folder, "gone"))))
        assertEquals(0, newestJava(emptyList()))
        folder.deleteRecursively()
    }
}
