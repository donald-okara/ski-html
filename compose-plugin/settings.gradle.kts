rootProject.name = "ski-compose"

pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    repositories {
        google()
        mavenCentral()
    }
}

// The samples are builds of their own: they use the plugin the way an app does.
include("marker", "render-android", "render-desktop", "plugin")

// Kotlin names every part of the marker after its project, also those that this computer can't build, so the name is set here.
project(":marker").name = "ski-compose-marker"
