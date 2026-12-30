package ski.gradle

import org.gradle.api.GradleException
import org.gradle.api.Plugin
import org.gradle.api.Project
import org.gradle.api.provider.Property
import org.gradle.api.provider.SetProperty
import java.util.Properties

/** What a person can set in `ski { }`. Nothing has to be. */
interface SkiExtension {
    /** Makes a video of each demo. It does if you say nothing. A still is always made. */
    val video: Property<Boolean>

    /** Also makes a live version, which runs in the slide. It takes a few minutes, and only works in a module with a web target. */
    val live: Property<Boolean>

    /** The build variant to draw, for an Android app with several. For example "freeDebug". */
    val variant: Property<String>

    /** Where ffmpeg is, if Ski can't find it. */
    val ffmpeg: Property<String>
}

/**
 * Adds the marker, and the task `skiExport`.
 *
 * Everything else is only set up when a Ski task is asked for by name. An ordinary build and the editor never see it.
 */
class SkiPlugin : Plugin<Project> {
    override fun apply(project: Project) {
        val settings = project.extensions.create("ski", SkiExtension::class.java)
        settings.video.convention(true)
        settings.live.convention(false)
        val job = Job(project, settings)
        var kind: String? = null

        project.pluginManager.withPlugin("org.jetbrains.kotlin.multiplatform") {
            kind = "multiplatform"
            job.see("org.jetbrains.kotlin.gradle.dsl.KotlinMultiplatformExtension", "Kotlin") { Multiplatform(job).setUp() }
        }
        for (id in listOf("com.android.application", "com.android.library")) project.pluginManager.withPlugin(id) {
            job.see("com.android.build.api.variant.AndroidComponentsExtension", "Android") { AndroidApp(job).setUp() }
            if (kind == null) kind = "android"
        }
        project.afterEvaluate {
            when {
                kind == null -> job.cannot("The Ski plugin is in ${project.path.ifRoot()}, which is not an Android module and not a Kotlin Multiplatform module. Move the line to the build.gradle.kts of the module with your composables.")
                // The marker is only words for the compiler here: nothing of it goes into the app.
                kind == "android" -> project.dependencies.add("compileOnly", job.library("marker"))
            }
        }
        job.addTasks()
    }
}

internal fun String.ifRoot() = if (this == ":") "the root project" else "\"$this\""

/** One module and what was asked of it. */
internal class Job(val project: Project, val settings: SkiExtension) {
    private val about = Properties().apply { SkiPlugin::class.java.getResourceAsStream("/ski/version.properties")!!.use(::load) }

    /** Only when somebody typed a Ski task. */
    val asked = project.gradle.startParameter.taskNames.any { it.substringAfterLast(':').startsWith("ski") }
    val buildFile = project.buildFile.relativeTo(project.rootDir).path

    /** Why a live version is not possible in this module. Empty when it is. */
    val whyNotLive: Property<String> = project.objects.property(String::class.java).convention("")

    /** The demos that are in the live version, as package and function. */
    val inLive: SetProperty<String> = project.objects.setProperty(String::class.java)

    /** How to turn live on, where it is possible and nobody asked. */
    val howLive: Property<String> = project.objects.property(String::class.java).convention("")

    /** Set when nothing can be drawn at all. */
    val whyNot: Property<String> = project.objects.property(String::class.java).convention("")

    val drawn = project.layout.buildDirectory.dir("ski/drawn")
    val live = project.layout.buildDirectory.dir("ski/live")
    /** Is there when a demo waits for its live version. */
    val done = project.layout.buildDirectory.file("ski/done")
    /** Where ffmpeg is in this run, or nothing. One look, so that everything after it says the same. */
    val ffmpeg = project.layout.buildDirectory.file("ski/ffmpeg.txt")
    val export = project.tasks.register("skiExport", SkiExport::class.java)

    // In this order: look if everything is there, draw, put the stills and videos in place, build the live version, and say how it went. The web takes
    // minutes, and a problem there shouldn't cost the rest.
    val place by lazy { project.tasks.register("skiPlace", SkiPlace::class.java) }

    // What the person typed after skiExport. It is asked for late, because Gradle fills it in late.
    val to = project.provider { export.get().to.orNull }
    val only = project.provider { export.get().only.orNull }

    /** A name for this module that no other app in the same talk is likely to have. */
    val from = (project.rootProject.name + project.path).lowercase().replace(Regex("[^a-z0-9]+"), "-").trim('-')

    fun library(name: String) = "${about["group"]}:ski-compose-$name:${about["version"]}"

    fun cannot(why: String) = whyNot.set(why)

    /** A plugin can only talk to another one that Gradle loaded in the same place. */
    fun see(type: String, name: String, work: () -> Unit) {
        try {
            Class.forName(type, false, SkiPlugin::class.java.classLoader)
        } catch (e: ClassNotFoundException) {
            throw GradleException(
                "The Ski plugin can't see the $name plugin, because Gradle loaded them in different places. " +
                    "In the build.gradle.kts of the root project, put the line of the Ski plugin next to the others, with \"apply false\" at the end.", e,
            )
        }
        work()
    }

    fun addTasks() {
        val problems = project.layout.buildDirectory.file("ski/problems.txt")
        val placed = project.layout.buildDirectory.file("ski/placed.txt")
        val startedIn = project.gradle.startParameter.currentDir
        export.configure { task ->
            task.group = "ski"
            task.description = "Exports the composables marked with @SkiDemo as stills, videos and live demos. Say where with --to <folder>."
            task.whyNot.set(whyNot)
            task.asked.set(asked)
            task.startedIn.set(startedIn)
            task.drawn.set(drawn)
            task.problems.set(problems)
            task.placed.set(placed)
            task.howLive.set(howLive)
            task.from.set(from)
            task.ffmpegIs.set(ffmpeg)
            task.ffmpeg.set(settings.ffmpeg)
            task.usesOnlyThisRun()
        }
        if (!asked) return
        // Part of Gradle. It finds the Javas on this computer.
        project.pluginManager.apply("jvm-toolchains")
        val look = project.tasks.register("skiLook", SkiLook::class.java) { task ->
            task.to.set(to)
            task.startedIn.set(startedIn)
            task.whyNot.set(whyNot)
            task.ffmpeg.set(settings.ffmpeg)
            task.ffmpegIs.set(ffmpeg)
            task.done.set(done)
            task.video.set(settings.video)
            task.only.set(only)
            task.sources.set(project.layout.projectDirectory.dir("src"))
            task.usesOnlyThisRun()
        }
        // What is missing is said before the long wait, and not after it.
        project.tasks.configureEach { if (it.name != "skiLook") it.mustRunAfter(look) }
        project.tasks.withType(SkiDraw::class.java).configureEach { task ->
            task.dependsOn(look)
            task.only.set(only)
            task.video.set(settings.video)
            task.live.set(settings.live)
            task.ffmpegIs.set(ffmpeg)
            task.out.set(drawn)
            task.usesOnlyThisRun()
        }
        place.configure { task ->
            task.to.set(to)
            task.startedIn.set(startedIn)
            task.drawn.set(drawn)
            task.done.set(done)
            task.problems.set(problems)
            task.placed.set(placed)
            task.whyNotLive.set(whyNotLive)
            task.inLive.set(inLive)
            task.from.set(from)
            task.ffmpegIs.set(ffmpeg)
            task.usesOnlyThisRun()
        }
        export.configure { it.dependsOn(look, place) }
    }
}
