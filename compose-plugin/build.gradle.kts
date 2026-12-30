plugins {
    alias(libs.plugins.kotlinMultiplatform) apply false
    alias(libs.plugins.kotlinJvm) apply false
    alias(libs.plugins.composeCompiler) apply false
}

// JitPack says which tag it builds in VERSION. Everywhere else it is the version of Ski itself, from package.json.
val skiVersion = providers.gradleProperty("skiVersion").orElse(providers.environmentVariable("VERSION")).orElse(
    providers.fileContents(layout.projectDirectory.file("../package.json")).asText.map { Regex("\"version\": \"([^\"]+)\"").find(it)!!.groupValues[1] },
)

allprojects {
    // The name JitPack gives to what it builds from this repository. With the same name here, nothing has to be renamed.
    group = "com.github.donald-okara.ski-html"
    version = skiVersion.get()
}

subprojects {
    apply(plugin = "maven-publish")
    extensions.configure<PublishingExtension> {
        repositories {
            maven {
                name = "folder"
                url = uri(providers.gradleProperty("skiMaven").orElse(rootProject.layout.buildDirectory.dir("maven").map { it.asFile.path }).get())
            }
        }
    }
}
