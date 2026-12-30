plugins {
    id("org.jetbrains.kotlin.multiplatform")
    id("com.android.kotlin.multiplatform.library")
    id("org.jetbrains.kotlin.plugin.compose")
    id("org.jetbrains.compose")
    id("com.github.donald-okara.ski-html")
}

kotlin {
    android {
        namespace = "com.example.bakery"
        compileSdk = 36
        minSdk = 26
        androidResources.enable = true
    }
    iosArm64()
    iosSimulatorArm64()

    // Ski draws the stills and the videos with this one,
    jvm()
    // and makes the interactive version with this one.
    @OptIn(org.jetbrains.kotlin.gradle.ExperimentalWasmDsl::class)
    wasmJs { browser() }

    sourceSets {
        commonMain.dependencies {
            implementation("org.jetbrains.compose.foundation:foundation:1.12.1")
            implementation("org.jetbrains.compose.material3:material3:1.12.0-alpha03")
            implementation("org.jetbrains.compose.components:components-resources:1.12.1")
            implementation("org.jetbrains.compose.ui:ui-tooling-preview:1.12.1")
        }
    }
}

// A video and a still come by themselves. The live version is something you ask for.
ski { live = true }

compose.resources { packageOfResClass = "com.example.bakery.res" }
