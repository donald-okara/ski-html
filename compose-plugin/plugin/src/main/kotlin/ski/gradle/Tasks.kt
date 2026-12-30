package ski.gradle

import org.gradle.api.DefaultTask
import org.gradle.api.GradleException
import org.gradle.api.JavaVersion
import org.gradle.api.file.ConfigurableFileCollection
import org.gradle.api.file.Directory
import org.gradle.api.file.DirectoryProperty
import org.gradle.api.file.FileSystemOperations
import org.gradle.api.file.RegularFile
import org.gradle.api.file.RegularFileProperty
import org.gradle.api.model.ObjectFactory
import org.gradle.api.provider.ListProperty
import org.gradle.api.provider.Property
import org.gradle.api.provider.SetProperty
import org.gradle.api.tasks.Classpath
import org.gradle.api.tasks.Input
import org.gradle.api.tasks.InputFiles
import org.gradle.api.tasks.Internal
import org.gradle.api.tasks.Optional
import org.gradle.api.tasks.OutputDirectory
import org.gradle.api.tasks.TaskAction
import org.gradle.api.tasks.options.Option
import org.gradle.process.ExecOperations
import org.gradle.work.DisableCachingByDefault
import java.io.File
import java.util.Properties
import java.util.zip.GZIPOutputStream
import org.gradle.jvm.toolchain.JavaToolchainService
import org.gradle.jvm.toolchain.JavaLanguageVersion
import java.util.zip.ZipFile
import java.io.InputStream
import javax.inject.Inject

/** The files go outside the project, so Gradle can't know if they are still good. */
internal fun DefaultTask.usesOnlyThisRun() = outputs.upToDateWhen { false }

/** The newest Java that classes were made for. It is in the first bytes of each. */
internal fun newestJava(places: Collection<File>): Int {
    fun java(file: InputStream) = file.readNBytes(8).let { if (it.size < 8) 0 else ((it[6].toInt() and 0xff) shl 8 or (it[7].toInt() and 0xff)) - 44 }
    return places.flatMap { place ->
        when {
            place.isDirectory -> place.walkTopDown().filter { it.extension == "class" }.map { it.inputStream().use(::java) }.toList()
            place.isFile -> ZipFile(place).use { zip -> zip.entries().asSequence().filter { it.name.endsWith(".class") && !it.name.startsWith("META-INF/") }.map { entry -> zip.getInputStream(entry).use(::java) }.toList() }
            else -> emptyList()
        }
    }.maxOrNull() ?: 0
}

/** The first thing of an export: sees that there is a folder, and looks for ffmpeg. */
@DisableCachingByDefault(because = "It only looks")
abstract class SkiLook @Inject constructor(private val objects: ObjectFactory) : DefaultTask() {
    @get:Input @get:Optional abstract val to: Property<String>
    @get:Internal abstract val startedIn: Property<File>
    @get:Input abstract val whyNot: Property<String>
    @get:Input @get:Optional abstract val ffmpeg: Property<String>
    @get:Internal abstract val ffmpegIs: RegularFileProperty
    @get:Internal abstract val done: RegularFileProperty
    @get:Input abstract val video: Property<Boolean>
    @get:Input @get:Optional abstract val only: Property<String>
    @get:Internal abstract val sources: DirectoryProperty

    @TaskAction
    fun look() {
        done.get().asFile.delete()
        if (whyNot.get().isNotEmpty()) throw GradleException(whyNot.get())
        place(to.orNull, startedIn.get())
        val named = Ffmpeg.named(ffmpeg.orNull)
        val found = Ffmpeg.find(named)
        ffmpegIs.get().asFile.apply { parentFile.mkdirs() }.writeText(found.orEmpty())
        if (found == null && wantsVideo()) Screen(objects, logger).say(
            listOf(line(), line(title("No videos this time"), ", because ${Ffmpeg.missing(named)}. You will get the stills."), line("To get videos too, stop this with Ctrl+C and do this first:")) +
                Ffmpeg.howToGet(named).map { line("  ", name(it)) } + listOf(line()),
        )
    }

    /** Read from the files, because nothing is compiled yet. When that finds no demo, what the module says counts. */
    private fun wantsVideo(): Boolean {
        val demos = sources.get().asFile.walkTopDown().filter { it.isFile && it.extension == "kt" }.map { it.readText() }.filter { "SkiDemo" in it }.flatMap(Source::marked).toList()
        val name = only.orNull
        // A name can be a constant, and then it may be the one.
        val drawn = if (name == null) demos else demos.filter { it.name == "\"$name\"" }.ifEmpty { demos.filter { !it.name.startsWith('"') } }
        return if (drawn.isEmpty()) video.get() else drawn.any { it.wantsVideo(video.get()) }
    }
}

/** What the renderer found: every demo of the module, with what was chosen for it. */
internal class Chosen(val name: String, val function: String, val video: Boolean, val live: Boolean) {
    companion object {
        fun all(drawn: File) = File(drawn, "_demos.txt").takeIf { it.isFile }?.readLines().orEmpty().map { it.split('\t') }.map { (name, function, video, live) -> Chosen(name, function, video == "true", live == "true") }
    }
}

/** Starts a renderer in a process of its own. Problems with a demo are written down for later, so that the others still get done. */
@DisableCachingByDefault(because = "The person may have asked for one demo only")
abstract class SkiDraw @Inject constructor(private val processes: ExecOperations) : DefaultTask() {
    @get:Classpath abstract val classes: ConfigurableFileCollection
    /** Android gives its classes this way. */
    @get:Classpath abstract val jars: ListProperty<RegularFile>
    @get:Classpath abstract val folders: ListProperty<Directory>
    @get:Classpath abstract val libraries: ConfigurableFileCollection
    /** What Android adds for local tests. In a library module, only this has the R classes, its own and those of all libraries. */
    @get:Classpath abstract val testJars: ListProperty<RegularFile>
    @get:Classpath abstract val testFolders: ListProperty<Directory>

    /** What Android's test setup wrote about the app's resources. Only for Android. */
    @get:InputFiles @get:Classpath abstract val androidSetup: ConfigurableFileCollection
    @get:Input abstract val main: Property<String>
    @get:Input @get:Optional abstract val only: Property<String>
    @get:Input abstract val video: Property<Boolean>
    @get:Input abstract val live: Property<Boolean>
    @get:Internal abstract val ffmpegIs: RegularFileProperty
    @get:OutputDirectory abstract val out: DirectoryProperty
    @get:Inject abstract val toolchains: JavaToolchainService

    @TaskAction
    fun draw() {
        val own = classes.files + jars.get().map { it.asFile } + folders.get().map { it.asFile }
        val setup = androidSetup.files.firstNotNullOfOrNull { folder -> File(folder, ANDROID_CONFIG).takeIf { it.isFile } }?.let(::simplerApp)
        val program = javaFor(own)
        val result = processes.javaexec { java ->
            program?.let { java.executable = it }
            java.mainClass.set(main)
            java.classpath(listOfNotNull(setup), own, testJars.get(), testFolders.get(), libraries)
            java.jvmArgs("-Djava.awt.headless=true", "-Xmx1536m", "--enable-native-access=ALL-UNNAMED", "-Dfile.encoding=UTF-8")
            java.systemProperty("ski.out", out.get().asFile.path)
            java.systemProperty("ski.classes", own.joinToString(File.pathSeparator))
            java.systemProperty("ski.demo", only.getOrElse(""))
            java.systemProperty("ski.video", video.get())
            java.systemProperty("ski.live", live.get())
            java.systemProperty("ski.ffmpeg", ffmpegIs.get().asFile.readText())
            java.isIgnoreExitValue = true
        }
        if (result.exitValue != 0) throw GradleException("The part of Ski that draws stopped before it was done. The reason is above. Run the same command with --info for more.")
    }

    /**
     * The Java for the drawing, or null for the one Gradle runs on. An app can be built for a newer Java than that, and
     * Android needs 21. Gradle knows which ones are on this computer, and can get one if the project lets it.
     */
    private fun javaFor(own: Collection<File>): String? {
        val now = JavaVersion.current().majorVersion.toInt()
        val needs = maxOf(if (androidSetup.isEmpty) 17 else 21, newestJava(own))
        if (needs <= now) return null
        return try {
            toolchains.launcherFor { it.languageVersion.set(JavaLanguageVersion.of(needs)) }.get().executablePath.asFile.path
        } catch (e: GradleException) {
            throw GradleException(
                "Drawing the demos of this app needs Java $needs, and Gradle runs on Java $now. " +
                    "In Android Studio: Settings, Build Tools, Gradle, and choose a JDK $needs there. In a terminal: set JAVA_HOME to Java $needs.", e,
            )
        }
    }

    /** The app without the parts that start by themselves, such as crash reports. A demo doesn't need them, and off a phone many of them fail. */
    private fun simplerApp(config: File): File {
        val words = Properties().apply { config.inputStream().use(::load) }
        val folder = File(temporaryDir, "android").apply { deleteRecursively(); mkdirs() }
        words.getProperty("android_merged_manifest")?.let(::File)?.takeIf { it.isFile }?.let { manifest ->
            val simpler = File(folder, "AndroidManifest.xml").apply { writeText(withoutStarters(manifest.readText())) }
            words.setProperty("android_merged_manifest", simpler.path)
        }
        File(folder, ANDROID_CONFIG).apply { parentFile.mkdirs() }.outputStream().use { words.store(it, null) }
        return folder
    }
}

internal const val ANDROID_CONFIG = "com/android/tools/test_config.properties"

internal fun withoutStarters(manifest: String) = listOf("provider", "service", "receiver").fold(manifest) { text, tag ->
    // First the ones that close themselves, so that one can't swallow what comes after it.
    text.replace(Regex("<$tag\\b(?:[^>\"]|\"[^\"]*\")*/>"), "").replace(Regex("<$tag\\b.*?</$tag>", RegexOption.DOT_MATCHES_ALL), "")
}

/** What a person runs. The work is done before it; this says how it went. */
@DisableCachingByDefault(because = "It only reports")
abstract class SkiExport : DefaultTask() {
    @get:Input @get:Optional
    @get:Option(option = "to", description = "The folder for the demos: a talk's folder, or its artifacts folder")
    abstract val to: Property<String>

    @get:Input @get:Optional
    @get:Option(option = "demo", description = "The name of one demo, to export only that one")
    abstract val only: Property<String>

    @get:Input abstract val whyNot: Property<String>
    @get:Input abstract val asked: Property<Boolean>
    @get:Internal abstract val startedIn: Property<File>
    @get:Internal abstract val drawn: DirectoryProperty
    @get:Internal abstract val problems: RegularFileProperty
    @get:Internal abstract val placed: RegularFileProperty
    @get:Internal abstract val ffmpegIs: RegularFileProperty
    @get:Input @get:Optional abstract val ffmpeg: Property<String>
    @get:Input abstract val howLive: Property<String>
    @get:Input abstract val from: Property<String>
    @get:Inject abstract val objects: ObjectFactory

    @TaskAction
    fun export() {
        if (!asked.get()) throw GradleException("Run skiExport by its own full name: ./gradlew skiExport --to path/to/my-talk")
        if (whyNot.get().isNotEmpty()) throw GradleException(whyNot.get())
        val site = place(to.orNull, startedIn.get())
        val names = placed.get().asFile.readLines().filter { it.isNotEmpty() }
        val now = names.mapNotNull { Report.placed(site, it) }
        val wanted = Chosen.all(drawn.get().asFile).filter { it.video }.map { it.name }
        val videos = ffmpegIs.get().asFile.readText().isNotEmpty() || names.none { it in wanted }
        val named = Ffmpeg.named(ffmpeg.orNull)
        val report = Report(
            site = site,
            placed = now,
            failed = Report.failures(drawn.get().asFile),
            problems = problems.get().asFile.readText().trim().let { if (it.isEmpty()) emptyList() else listOf(it) },
            howLive = howLive.get(),
            megabytes = File(site, "_live/${from.get()}/build.json").takeIf { file -> file.isFile && now.any { it.live } }?.let { Details.number(it.readText(), "megabytes") },
            noVideos = if (videos) emptyList() else listOf(Ffmpeg.missing(named)) + Ffmpeg.howToGet(named),
            oldVideos = !videos && now.any { it.video && it.name in wanted },
        )
        val screen = Screen(objects, logger)
        if (report.placed.isNotEmpty()) {
            screen.say(listOf(line()))
            if (report.fine) screen.celebrate(report.beside(), report.below()) else screen.say(report.beside() + report.below())
        }
        val wrong = report.wrong()
        if (wrong.isNotEmpty()) throw GradleException(wrong)
    }
}

/** Puts what was drawn in the folder the person names. */
@DisableCachingByDefault(because = "It writes where the person says")
abstract class SkiPlace @Inject constructor(private val files: FileSystemOperations) : DefaultTask() {
    @get:Input @get:Optional abstract val to: Property<String>
    @get:Internal abstract val startedIn: Property<File>
    @get:Internal abstract val drawn: DirectoryProperty
    @get:Internal abstract val done: RegularFileProperty
    @get:Internal abstract val problems: RegularFileProperty
    @get:Internal abstract val placed: RegularFileProperty
    @get:Input abstract val whyNotLive: Property<String>
    @get:Input abstract val inLive: SetProperty<String>
    @get:Input abstract val from: Property<String>
    @get:Internal abstract val ffmpegIs: RegularFileProperty

    @TaskAction
    fun export() {
        val site = place(to.orNull, startedIn.get())
        val drawnFiles = drawn.get().asFile
        val found = File(drawnFiles, "problems.txt").takeIf { it.isFile }?.readText()?.trim().orEmpty().lines().filter { it.isNotEmpty() }.toMutableList()
        val demos = drawnFiles.listFiles().orEmpty().filter { File(it, "artifact.json").isFile }.sortedBy { it.name }
        val chosen = Chosen.all(drawnFiles).associateBy { it.name }
        val ffmpeg = ffmpegIs.get().asFile.readText().isNotEmpty()
        val live = LiveFolder(site, from.get())
        val names = mutableListOf<String>()
        var waiting = false
        for (demo in demos) {
            val target = File(site, demo.name)
            val owner = File(target, "artifact.json").takeIf { it.isFile }?.let { Details.word(it.readText(), "from") }
            if (owner != null && owner != from.get()) {
                found += "There already is a demo called \"${demo.name}\" in $site, from another project ($owner). Give one of the two another name."
                continue
            }
            files.copy { it.from(demo) { from -> from.exclude("artifact.json") }; it.into(target) }
            val wants = chosen.getValue(demo.name)
            val clip = File(target, "clip.mp4")
            // One of an earlier export would show something that nobody wants any more. Without the owner's name in it, it may not be from Ski.
            if (!wants.video && owner != null) clip.delete()
            val noVideo = if (!wants.video) Missing(Report.NOT_CHOSEN, chosen = false) else if (clip.isFile) null else Missing(if (ffmpeg) "It was not made" else "ffmpeg was not found during the export", chosen = true)
            val comes = wants.live && whyNotLive.get().isEmpty() && wants.function in inLive.get()
            if (comes) waiting = true else live.forget(demo.name)
            // Until the live version is there, it isn't promised.
            val notLive = when {
                comes -> Report.NOT_FINISHED
                whyNotLive.get().isNotEmpty() -> whyNotLive.get()
                wants.live -> Report.NOT_SHARED
                else -> Report.NOT_CHOSEN
            }
            File(target, "artifact.json").writeText(Details.finish(File(demo, "artifact.json").readText(), from.get(), noVideo, Missing(notLive, wants.live)))
            names += demo.name
        }
        if (waiting) done.get().asFile.writeText("")
        placed.get().asFile.writeText(names.joinToString("\n"))
        problems.get().asFile.writeText(found.joinToString("\n"))
        // skiExport says how it went, at the end. The web build comes first and can take minutes, or fail, so this is for before that.
        if (!waiting) return
        val wrong = Report(site, names.mapNotNull { Report.placed(site, it) }, Report.failures(drawnFiles), found, "", null, emptyList(), false).wrong()
        if (wrong.isNotEmpty()) logger.warn("\n$wrong\n")
        logger.lifecycle("Ski: the stills${if (names.any { File(drawnFiles, "$it/clip.mp4").isFile }) " and videos" else ""} are ready. Now the live version, which takes a minute or two.")
    }
}

/** The live version of a module's demos: one app for all of them, in a folder that only Ski writes in. */
internal class LiveFolder(site: File, from: String) {
    val app = File(site, "_live/$from")
    private val list = File(app, "demos.json")
    val sizes get() = list.takeIf { it.isFile }?.readText()?.let(Details::sizes).orEmpty()

    fun write(sizes: Map<String, List<Any>>) = list.writeText(Details.write(sizes))

    /** Takes one demo off the list. The app itself goes when nothing uses it any more. */
    fun forget(name: String) {
        val left = sizes.takeIf { name in it }?.minus(name) ?: return
        if (left.isNotEmpty()) return write(left)
        app.deleteRecursively()
        // Only goes when it is empty.
        app.parentFile.delete()
    }
}

internal fun place(to: String?, startedIn: File): File {
    if (to.isNullOrBlank()) throw GradleException("Say where the demos should go, for example the folder of your talk: ./gradlew skiExport --to path/to/my-talk")
    val folder = File(to.replaceFirst(Regex("^~(?=/|$)"), System.getProperty("user.home"))).let { if (it.isAbsolute) it else File(startedIn, to) }.normalize()
    if (folder.isFile) throw GradleException("$folder is a file. Name a folder.")
    return if (Report.isTalk(folder)) File(folder, "artifacts") else folder
}

/** Adds the live version after the stills and videos are safe, because it takes minutes and can fail on its own. */
@DisableCachingByDefault(because = "It writes where the person says")
abstract class SkiLive @Inject constructor(private val files: FileSystemOperations) : DefaultTask() {
    @get:Internal abstract val to: Property<String>
    @get:Internal abstract val startedIn: Property<File>
    @get:Internal abstract val drawn: DirectoryProperty
    @get:Input abstract val inLive: SetProperty<String>
    @get:Input abstract val from: Property<String>
    /** The bundle, and the files the app loads while it runs. */
    @get:InputFiles abstract val bundle: ConfigurableFileCollection
    @get:InputFiles abstract val resources: ConfigurableFileCollection
    @get:Input abstract val script: Property<String>

    @TaskAction
    fun export() {
        val site = place(to.orNull, startedIn.get())
        // What the new app has in it. With --demo, that is still every live demo of the module.
        val inside = Chosen.all(drawn.get().asFile).filter { it.live && it.function in inLive.get() }.map { it.name }.toSet()
        val done = drawn.get().asFile.listFiles().orEmpty().filter { demo ->
            demo.name in inside && File(demo, "artifact.json").isFile && ownJson(site, demo.name) != null
        }
        if (done.isEmpty()) return
        val live = LiveFolder(site, from.get())
        val app = live.app
        val before = live.sizes
        files.sync {
            it.from(resources) { own -> own.exclude("*.html", "**/*.map") }
            it.from(bundle) { own -> own.exclude("*.html", "**/*.map") }
            it.into(app)
        }
        for (name in WEB_FILES) File(app, name).apply { parentFile.mkdirs() }.outputStream().use { out -> SkiPlugin::class.java.getResourceAsStream("/ski/web/$name")!!.use { it.copyTo(out) } }
        File(app, "index.html").writeText(File(app, "index.html").readText().replace("SCRIPT", script.get()))
        // With --demo, the others are still in the same live build.
        val sizes = before.filterKeys { it in inside } + done.associate { it.name to Details.size(File(it, "artifact.json").readText()) }
        live.write(sizes)
        // The old app had these and the new one doesn't, so their slides shouldn't look for them.
        for (name in before.keys - sizes.keys) ownJson(site, name)?.let { it.writeText(Details.finish(it.readText(), from.get(), Details.missing(it.readText(), "video"), Missing(Report.NOT_CHOSEN, chosen = false))) }
        val megabytes = Math.round(app.walkTopDown().filter { it.isFile && !it.startsWith(File(app, "fonts")) }.sumOf(::zipped) / 100_000.0) / 10.0
        // The slide looks for this file to know the live version is here, and shows the size to readers.
        File(app, "build.json").writeText("{\"megabytes\":$megabytes}\n")
        for (demo in done) ownJson(site, demo.name)!!.let { it.writeText(Details.finish(it.readText(), from.get(), Details.missing(it.readText(), "video"), null)) }
    }

    private fun ownJson(site: File, name: String) = File(site, "$name/artifact.json").takeIf { it.isFile && Details.word(it.readText(), "from") == from.get() }

    private fun zipped(file: File): Long {
        var size = 0L
        val counter = object : java.io.OutputStream() {
            override fun write(b: Int) { size++ }
            override fun write(b: ByteArray, off: Int, len: Int) { size += len }
        }
        GZIPOutputStream(counter).use { out -> file.inputStream().use { it.copyTo(out) } }
        return size
    }
}

private val WEB_FILES = listOf("index.html", "bridge.js", "FONTS-OFL.txt") +
    (0..9).map { "fonts/notocoloremoji/v39/Yq6P-KqIXTD0t4D9z1ESnKM3-HpFabsE4tq3luCC7p-aXxcn.$it.woff2" }
