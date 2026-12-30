package ski.gradle

import org.gradle.api.GradleException
import org.gradle.api.artifacts.Configuration
import org.gradle.api.artifacts.ProjectDependency
import org.gradle.api.artifacts.component.ModuleComponentSelector
import org.gradle.api.artifacts.component.ProjectComponentSelector
import org.gradle.api.artifacts.repositories.IvyArtifactRepository
import org.gradle.api.artifacts.result.UnresolvedDependencyResult
import org.gradle.api.attributes.Attribute
import org.gradle.api.attributes.Usage
import org.gradle.api.initialization.resolve.RepositoriesMode
import org.gradle.api.internal.GradleInternal
import org.gradle.api.provider.Provider
import org.jetbrains.kotlin.gradle.dsl.KotlinMultiplatformExtension
import org.jetbrains.kotlin.gradle.plugin.KotlinPlatformType
import org.jetbrains.kotlin.gradle.plugin.KotlinSourceSet
import org.jetbrains.kotlin.gradle.targets.js.ir.KotlinJsIrTarget
import org.jetbrains.kotlin.gradle.targets.js.webpack.KotlinWebpack
import org.jetbrains.kotlin.gradle.targets.jvm.KotlinJvmTarget
import java.io.File

/** Stills and videos from the desktop target, and the live version from the web target. */
internal class Multiplatform(private val job: Job) {
    private val project = job.project
    private val kotlin = project.extensions.getByType(KotlinMultiplatformExtension::class.java)
    private val build = job.buildFile

    fun setUp() {
        kotlin.sourceSets.named("commonMain") { set -> set.dependencies { implementation(job.library("marker")) } }
        if (!job.asked) return
        kotlin.targets.withType(KotlinJsIrTarget::class.java).all { target ->
            // Webpack is only set up for a target that makes a program. This only happens during an export.
            if (target.platformType == KotlinPlatformType.wasm) target.binaries.executable()
        }
        project.afterEvaluate {
            pictures()
        }
        // Kotlin only knows which code belongs to which target when every module has been read.
        project.gradle.projectsEvaluated { live() }
    }

    /**
     * Kotlin adds the addresses of its web tools to the project, and a strict setting stops the whole build for it.
     * A project that lists those addresses itself is fine. Gradle has no public way to ask, so without an answer Ski just tries.
     */
    private fun webToolsAreRefused(): Boolean = try {
        val places = (project.gradle as GradleInternal).settings.dependencyResolutionManagement
        places.repositoriesMode.get() == RepositoriesMode.FAIL_ON_PROJECT_REPOS && places.repositories.none { it is IvyArtifactRepository }
    } catch (e: Exception) {
        false
    } catch (e: LinkageError) {
        false
    }

    private fun pictures() {
        val target = kotlin.targets.withType(KotlinJvmTarget::class.java).firstOrNull()
        if (target == null) {
            // An app that is multiplatform for Android and iPhone can still be drawn the Android way.
            if (project.pluginManager.hasPlugin("com.android.application") || project.pluginManager.hasPlugin("com.android.library")) return
            return job.whyNot.set(blockers("jvm()", KotlinPlatformType.jvm).map {
                "This module has no desktop target, and that is what draws the stills and the videos. In $build, add this line to kotlin { }:\n    jvm()\n" +
                    "Your app stays the same: it is only one more way to build the module.$it"
            })
        }
        val main = target.compilations.getByName("main")
        val runtime = project.configurations.getByName(main.runtimeDependencyConfigurationName!!)
        val libraries = project.configurations.create("skiDesktop") { more ->
            more.isCanBeConsumed = false
            more.isCanBeResolved = true
            more.extendsFrom(runtime)
            more.copyAttributes(runtime)
        }
        // Asked of a copy, because Android warns when the real one is read this early.
        val own by lazy {
            project.configurations.detachedConfiguration(*runtime.allDependencies.toTypedArray()).also {
                it.dependencyConstraints.addAll(runtime.allDependencyConstraints)
                it.copyAttributes(runtime)
            }
        }
        fun add(library: Provider<String>) = libraries.dependencies.addLater(library.map(project.dependencies::create))
        add(project.provider { job.library("render-desktop") })
        // The same versions as the module's own Compose and coroutines, or they don't fit together.
        add(project.provider { own.versionOf("org.jetbrains.kotlinx:kotlinx-coroutines-core") }.map { "org.jetbrains.kotlinx:kotlinx-coroutines-test:$it" })
        add(project.provider { own.versionOf("org.jetbrains.skiko:skiko") }.map { "org.jetbrains.skiko:skiko-awt-runtime-${computer()}:$it" })

        val draw = project.tasks.register("skiDraw", SkiDraw::class.java) { task ->
            task.main.set("ski.render.desktop.MainKt")
            task.classes.from(main.output.allOutputs)
            task.libraries.from(libraries)
        }
        job.place.configure { it.dependsOn(draw) }
    }

    private fun live() {
        // Nothing to show, so nothing to build.
        if (project.tasks.findByName("skiDraw") == null) return
        // In every set of the module, so that one in the wrong place gets an answer too.
        val asked = kotlin.sourceSets.filter { !it.name.contains("Test") }.flatMap { set -> set.files().map { it.third } }.distinct()
            .flatMap(Source::marked).any { it.wantsLive(job.settings.live.get()) }
        val webs = kotlin.targets.withType(KotlinJsIrTarget::class.java).filter { it.platformType == KotlinPlatformType.wasm }
        val target = webs.firstOrNull { web -> web.isBrowserConfigured }
        if (!asked) {
            if (target != null) job.howLive.set("To see them live in the slide too, add this to $build: ski { live = true }")
            return
        }
        if (target == null) {
            val line = "wasmJs { browser() }"
            return if (webs.isEmpty()) job.whyNotLive.set(blockers(line, KotlinPlatformType.wasm).map { "This module has no web target. To get one, add this line to kotlin { } in $build: $line$it" })
            else job.whyNotLive.set("The web target of this module is not for a browser. In $build, change it to: $line")
        }
        if (webToolsAreRefused()) return job.whyNotLive.set(
            "Kotlin has to download Node for the web, and settings.gradle.kts of this project refuses it. " +
                "In settings.gradle.kts, change RepositoriesMode.FAIL_ON_PROJECT_REPOS to RepositoriesMode.PREFER_PROJECT, and export again",
        )
        val main = target.compilations.getByName("main")
        val sets = main.allKotlinSourceSets
        val files = sets.flatMap { set -> set.files().map { Found(set, it.first, it.second, it.third) } }
        fun chosen(text: String) = Source.marked(text).filter { it.wantsLive(job.settings.live.get()) }
        val marked = files.filter { chosen(it.text).isNotEmpty() }
        if (marked.isEmpty()) return job.whyNotLive.set(Report.NOT_SHARED)
        job.inLive.set(marked.flatMap { file -> chosen(file.text).map { it.path(file.text) } })

        val made = project.layout.buildDirectory.dir("ski/source").get().asFile
        made.deleteRecursively()
        for (file in (marked + files.filter { Source.hasMain(it.text) }).distinct()) {
            // The build gets our copy of the file in its place. The path in the package stays the same, and so does its class.
            file.set.kotlin.exclude(file.path)
            File(made, "${file.set.name}/ski/${file.path}").apply { parentFile.mkdirs() }.writeText(if (file in marked) Source.open(file.text, chosen(file.text)) else Source.renameMain(file.text))
            file.set.kotlin.srcDir(File(made, file.set.name))
        }
        val template = SkiPlugin::class.java.getResource("/ski/Main.kt.txt")!!.readText()
        File(made, "page/SkiMain.kt").apply { parentFile.mkdirs() }.writeText(Source.main(template, marked.map { it.text to chosen(it.text) }))
        main.defaultSourceSet.kotlin.srcDir(File(made, "page"))
        ownLockFile()

        val webpack = project.tasks.named("${target.name}BrowserProductionWebpack", KotlinWebpack::class.java)
        val live = project.tasks.register("skiLive", SkiLive::class.java) { task ->
            task.to.set(job.to)
            task.startedIn.set(project.gradle.startParameter.currentDir)
            task.drawn.set(job.drawn)
            task.inLive.set(job.inLive)
            task.from.set(job.from)
            task.bundle.from(webpack.flatMap { it.outputDirectory })
            task.resources.from(project.tasks.named(main.processResourcesTaskName))
            task.script.set(webpack.flatMap { it.mainOutputFileName })
            task.usesOnlyThisRun()
            task.mustRunAfter(job.place)
        }
        // When nothing came out, nobody should wait for the web.
        val done = job.done.get().asFile
        val steps = listOf(main.compileKotlinTaskName, webpack.name) + project.tasks.names.filter { "ProductionExecutable" in it && it.contains(target.name, ignoreCase = true) }
        for (step in steps) project.tasks.named(step) { it.mustRunAfter(job.place); it.onlyIf("Ski has something to show") { done.exists() } }
        job.export.configure { it.dependsOn(live) }
    }

    private class Found(val set: KotlinSourceSet, val path: String, val file: File, val text: String)

    /** Only looks at files the person wrote. */
    private fun KotlinSourceSet.files(): List<Triple<String, File, String>> {
        val building = project.layout.buildDirectory.get().asFile
        return kotlin.srcDirs.filter { it.isDirectory && !it.startsWith(building) }.flatMap { root ->
            root.walkTopDown().filter { it.isFile && it.extension == "kt" }.map { Triple(it.relativeTo(root).invariantSeparatorsPath, it, it.readText()) }
        }
    }

    /** Kotlin keeps a list of web packages in the project, and stops when it changes. An export shouldn't touch it. */
    private fun ownLockFile() {
        val folder = project.rootProject.layout.buildDirectory.dir("ski/kotlin-js-store").get().asFile
        for (name in listOf("kotlinWasmYarn", "kotlinYarn")) {
            val yarn = project.rootProject.extensions.findByName(name) ?: continue
            try {
                yarn.javaClass.getMethod("setLockFileDirectory", File::class.java).invoke(yarn, folder)
            } catch (e: ReflectiveOperationException) {
                project.logger.info("Ski: could not move the lock file of $name", e)
            }
        }
    }

    /** The libraries and modules that stand in the way of a target, asked of the places the project gets them from. */
    private fun blockers(line: String, platform: KotlinPlatformType): Provider<String> {
        val wanted = kotlin.sourceSets.getByName("commonMain").let { listOf(it.implementationConfigurationName, it.apiConfigurationName) }
            .flatMap { project.configurations.getByName(it).allDependencies }
        val test = project.configurations.detachedConfiguration(*wanted.map { it.copy().also { copy -> if (copy is ProjectDependency) copy.isTransitive = false } }.toTypedArray())
        test.attributes.apply {
            attribute(Usage.USAGE_ATTRIBUTE, project.objects.named(Usage::class.java, if (platform == KotlinPlatformType.jvm) Usage.JAVA_RUNTIME else "kotlin-runtime"))
            attribute(KotlinPlatformType.attribute, platform)
            if (platform == KotlinPlatformType.wasm) attribute(Attribute.of("org.jetbrains.kotlin.wasm.target", String::class.java), "js")
        }
        // Gradle only allows the question itself later, when it works out what to run.
        return project.provider { stuck(test, line) }
    }

    private fun stuck(test: Configuration, line: String): String = try {
        val stuck = test.incoming.resolutionResult.allDependencies.filterIsInstance<UnresolvedDependencyResult>().map {
            when (val it = it.attempted) {
                is ProjectComponentSelector -> "the module ${it.projectPath}, which needs the same line"
                is ModuleComponentSelector -> "${it.group}:${it.module}:${it.version}"
                else -> it.displayName
            }
        }.distinct().sorted()
        if (stuck.isEmpty()) "" else "\n$line will not work yet, because these have no version for it:\n${stuck.joinToString("\n") { "    $it" }}\n" +
            "Move the composables you want to show to a module without them, or look for a newer version."
    } catch (e: Exception) {
        project.logger.info("Ski: could not check the libraries", e)
        ""
    }

    private fun computer(): String {
        val os = System.getProperty("os.name").lowercase()
        val chip = if (System.getProperty("os.arch") in listOf("aarch64", "arm64")) "arm64" else "x64"
        return (if ("mac" in os) "macos" else if ("win" in os) "windows" else "linux") + "-$chip"
    }
}

internal fun Configuration.copyAttributes(other: Configuration) {
    @Suppress("UNCHECKED_CAST")
    for (key in other.attributes.keySet()) attributes.attribute(key as Attribute<Any>, other.attributes.getAttribute(key)!!)
}

internal fun Configuration.versionOf(library: String): String =
    incoming.resolutionResult.allComponents.mapNotNull { it.moduleVersion }.firstOrNull { "${it.group}:${it.name}" == library }?.version
        ?: throw GradleException("This module doesn't use Compose: $library is not among its libraries. Put the Ski plugin in the module with your composables.")
