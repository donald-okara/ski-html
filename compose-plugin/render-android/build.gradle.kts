import org.gradle.api.artifacts.transform.InputArtifact
import org.gradle.api.artifacts.transform.TransformAction
import org.gradle.api.artifacts.transform.TransformOutputs
import org.gradle.api.artifacts.transform.TransformParameters
import org.jetbrains.kotlin.gradle.dsl.JvmTarget
import java.util.zip.ZipFile

plugins {
    alias(libs.plugins.kotlinJvm)
    alias(libs.plugins.composeCompiler)
}

// An ordinary jar, not an Android library: it only ever runs on a computer. That way it builds without the Android SDK.
kotlin {
    compilerOptions { jvmTarget = JvmTarget.JVM_17 }
    sourceSets.main { kotlin.srcDir("../render-shared/src") }
}
java {
    sourceCompatibility = JavaVersion.VERSION_17
    targetCompatibility = JavaVersion.VERSION_17
}

/** Takes the classes out of an Android library, to compile with. */
abstract class AarClasses : TransformAction<TransformParameters.None> {
    @get:InputArtifact
    abstract val aar: Provider<FileSystemLocation>

    override fun transform(outputs: TransformOutputs) {
        val file = aar.get().asFile
        ZipFile(file).use { zip ->
            val classes = zip.getEntry("classes.jar") ?: return
            outputs.file("${file.nameWithoutExtension}.jar").outputStream().use { zip.getInputStream(classes).copyTo(it) }
        }
    }
}

val androidLibraries: Configuration by configurations.creating { isTransitive = false }
val kind = Attribute.of("artifactType", String::class.java)

dependencies {
    registerTransform(AarClasses::class) {
        from.attribute(kind, "aar")
        to.attribute(kind, "aar-classes")
    }
    implementation(project(":ski-compose-marker"))
    implementation(libs.robolectric)
    implementation(libs.junit)

    // The app brings its own Compose and activity. These are only to compile with, and old, so that older apps work too.
    val compose = libs.versions.androidCompose.get()
    for (part in listOf("runtime:runtime", "ui:ui", "ui:ui-geometry", "ui:ui-graphics", "ui:ui-text", "ui:ui-unit", "ui:ui-util"))
        androidLibraries("androidx.compose.$part-android:$compose@aar")
    val activity = libs.versions.androidActivity.get()
    androidLibraries("androidx.activity:activity:$activity@aar")
    androidLibraries("androidx.activity:activity-compose:$activity@aar")
    androidLibraries("androidx.core:core:1.16.0@aar")
    androidLibraries("androidx.savedstate:savedstate-android:1.3.0@aar")
    androidLibraries("androidx.lifecycle:lifecycle-viewmodel-android:${libs.versions.androidLifecycle.get()}@aar")
    androidLibraries("androidx.lifecycle:lifecycle-runtime-android:${libs.versions.androidLifecycle.get()}@aar")
    compileOnly("androidx.lifecycle:lifecycle-common-jvm:${libs.versions.androidLifecycle.get()}")
    compileOnly("androidx.collection:collection-jvm:1.5.0")
    compileOnly("org.jetbrains.kotlinx:kotlinx-coroutines-core:${libs.versions.coroutines.get()}")
    compileOnly(libs.android.all)
    compileOnly(androidLibraries.incoming.artifactView { attributes.attribute(kind, "aar-classes") }.files)
}

publishing.publications.create<MavenPublication>("jar") {
    artifactId = "ski-compose-render-android"
    from(components["java"])
}
