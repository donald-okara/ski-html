import org.jetbrains.kotlin.gradle.dsl.JvmTarget
import org.jetbrains.kotlin.gradle.dsl.KotlinVersion

plugins {
    `java-gradle-plugin`
    alias(libs.plugins.kotlinJvm)
}

kotlin {
    compilerOptions {
        jvmTarget = JvmTarget.JVM_17
        languageVersion = KotlinVersion.KOTLIN_2_2
        apiVersion = KotlinVersion.KOTLIN_2_2
    }
}
java {
    sourceCompatibility = JavaVersion.VERSION_17
    targetCompatibility = JavaVersion.VERSION_17
}

dependencies {
    // The project brings its own Kotlin and Android plugins. These are only to compile with.
    compileOnly(libs.kgp.api)
    compileOnly(libs.agp.api)
    testImplementation(libs.junit)
}

gradlePlugin {
    plugins.create("ski") {
        // The id is the group, so that JitPack's address for it is the one Gradle looks for.
        id = project.group.toString()
        implementationClass = "ski.gradle.SkiPlugin"
        displayName = "Ski for Compose"
        description = "Exports composables as demos for Ski slides"
    }
}

// The plugin asks for the marker and the renderers of its own version.
val writeVersion by tasks.registering(WriteProperties::class) {
    destinationFile = layout.buildDirectory.file("version/ski/version.properties")
    property("version", project.version.toString())
    property("group", project.group.toString())
}
sourceSets.main { resources.srcDir(files(layout.buildDirectory.dir("version")).builtBy(writeVersion)) }

// Sunguch the hare is in the same dots here as in the ski command.
tasks.processResources { from("../../cli/sunguch.txt") { into("ski") } }

publishing.publications.withType<MavenPublication>().configureEach { if (name == "pluginMaven") artifactId = "ski-compose-plugin" }
afterEvaluate { publishing.publications.withType<MavenPublication>().configureEach { if (name == "pluginMaven") artifactId = "ski-compose-plugin" } }
