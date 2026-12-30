rootProject.name = "garden"

// Where the Ski plugin comes from. A folder on this computer while it is being made, and JitPack for everybody else.
pluginManagement {
    val ski = providers.gradleProperty("skiMaven").getOrElse("https://jitpack.io")
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
        maven(ski)
    }
    plugins { id("com.github.donald-okara.ski-html") version providers.gradleProperty("skiVersion").get() }
}

dependencyResolutionManagement {
    repositories {
        google()
        mavenCentral()
        maven(providers.gradleProperty("skiMaven").getOrElse("https://jitpack.io"))
    }
}

include(":app", ":seeds")
