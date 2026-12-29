plugins {
    alias(libs.plugins.kotlinMultiplatform)
    alias(libs.plugins.composeCompiler)
    alias(libs.plugins.compose)
}

kotlin {
    jvm()

    @OptIn(org.jetbrains.kotlin.gradle.ExperimentalWasmDsl::class)
    wasmJs {
        outputModuleName = "artifacts"
        browser {
            commonWebpackConfig { outputFileName = "artifacts.js" }
        }
        binaries.executable()
    }

    sourceSets {
        commonMain.dependencies {
            implementation(libs.runtime)
            implementation(libs.foundation)
            implementation(libs.ui)
            implementation(libs.resources)
            implementation(libs.material3)
            implementation(libs.adaptive.layout)
            implementation(libs.adaptive.navigation)
            implementation(libs.navigationSuite)
            implementation(libs.icons)
        }
        jvmMain.dependencies {
            implementation(compose.desktop.currentOs)
            implementation(libs.coroutines.swing)
        }
    }
}

compose.resources {
    packageOfResClass = "ski.artifacts.generated"
}

/** Draws still.png and the frames of the clip. Usage: ./gradlew renderArtifacts -Pout=/some/folder */
tasks.register<JavaExec>("renderArtifacts") {
    val jvm = kotlin.jvm().compilations.getByName("main")
    dependsOn(jvm.compileTaskProvider, "jvmProcessResources")
    classpath = files(jvm.output.allOutputs, jvm.runtimeDependencyFiles)
    mainClass = "ski.artifacts.RenderKt"
    jvmArgs("-Djava.awt.headless=true", "-Xmx1g")
    args(providers.gradleProperty("out").getOrElse(layout.buildDirectory.dir("artifacts").get().asFile.path))
}
