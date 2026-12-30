package ski.gradle

import com.android.build.api.artifact.ScopedArtifact
import com.android.build.api.dsl.CommonExtension
import com.android.build.api.variant.AndroidComponentsExtension
import com.android.build.api.variant.HasUnitTest
import com.android.build.api.variant.ScopedArtifacts
import com.android.build.api.variant.Variant
import org.gradle.api.attributes.Attribute

/** Stills and videos of an Android module, drawn on this computer with the setup Android has for its own local tests. */
internal class AndroidApp(private val job: Job) {
    private val project = job.project
    private var chosen: String? = null

    fun setUp() {
        if (!job.asked) return
        val android = project.extensions.getByType(AndroidComponentsExtension::class.java)
        android.finalizeDsl { (project.extensions.getByName("android") as CommonExtension).testOptions.unitTests.isIncludeAndroidResources = true }
        val seen = mutableListOf<String>()
        android.onVariants { variant ->
            seen += variant.name
            // The first one that can be tested is the plain debug build, unless the person named one.
            if (chosen == null && variant.canTest() && job.settings.variant.getOrElse(variant.name) == variant.name && !hasDesktop()) {
                chosen = variant.name
                draw(variant)
            }
        }
        project.afterEvaluate {
            project.afterEvaluate {
                if (chosen == null && !hasDesktop()) job.cannot(
                    if (job.settings.variant.isPresent) "There is no variant \"${job.settings.variant.get()}\" that Ski can draw. This module has: ${seen.joinToString()}. Name a debug one in ski { variant = \"...\" }."
                    else "None of the variants of this module can be tested on a computer, and Ski draws the same way. See that unit tests are not switched off in ${job.buildFile}.",
                )
            }
        }
        if (!project.pluginManager.hasPlugin("org.jetbrains.kotlin.multiplatform")) job.whyNotLive.set(Report.ANDROID_ONLY)
    }

    private fun hasDesktop() = project.pluginManager.hasPlugin("org.jetbrains.kotlin.multiplatform") && Desktop.isIn(project)

    @Suppress("DEPRECATION")
    private fun Variant.canTest() = (this as? HasUnitTest)?.unitTest != null

    private fun draw(variant: Variant) {
        val android = project.extensions.getByType(AndroidComponentsExtension::class.java)
        @Suppress("DEPRECATION")
        val test = (variant as HasUnitTest).unitTest!!
        val runtime = test.runtimeConfiguration
        project.dependencies.add("testRuntimeOnly", job.library("render-android"))
        val libraries = runtime.incoming.artifactView { it.attributes.attribute(Attribute.of("artifactType", String::class.java), "android-classes-jar") }.files

        val draw = project.tasks.register("skiDraw", SkiDraw::class.java) { task ->
            task.main.set("ski.render.android.SkiRenderKt")
            // Last, as Android does it: Robolectric only looks at the names in it.
            task.libraries.from(libraries, android.sdkComponents.bootClasspath)
        }
        variant.artifacts.forScope(ScopedArtifacts.Scope.PROJECT).use(draw).toGet(ScopedArtifact.CLASSES, SkiDraw::jars, SkiDraw::folders)
        test.artifacts.forScope(ScopedArtifacts.Scope.PROJECT).use(draw).toGet(ScopedArtifact.CLASSES, SkiDraw::testJars, SkiDraw::testFolders)
        project.afterEvaluate {
            // What Android writes for its own tests: where the app's resources, pictures and manifest are.
            val name = test.name.replaceFirstChar(Char::uppercase)
            draw.configure { it.androidSetup.from(project.tasks.named("generate${name}Config")) }
        }
        job.place.configure { it.dependsOn(draw) }
    }
}

/** In a class of its own, so that an Android-only project never loads the multiplatform part of Kotlin. */
internal object Desktop {
    fun isIn(project: org.gradle.api.Project) = project.extensions.getByType(org.jetbrains.kotlin.gradle.dsl.KotlinMultiplatformExtension::class.java)
        .targets.any { it is org.jetbrains.kotlin.gradle.targets.jvm.KotlinJvmTarget }
}
