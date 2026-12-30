import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    alias(libs.plugins.kotlinJvm)
    alias(libs.plugins.composeCompiler)
}

kotlin {
    compilerOptions { jvmTarget = JvmTarget.JVM_11 }
    sourceSets.main { kotlin.srcDir("../render-shared/src") }
}
java {
    sourceCompatibility = JavaVersion.VERSION_11
    targetCompatibility = JavaVersion.VERSION_11
}

dependencies {
    implementation(project(":ski-compose-marker"))
    // The app brings its own Compose. This one is only to compile with.
    compileOnly(libs.compose.ui)
    compileOnly(libs.coroutines.test)
    testImplementation(libs.junit)
    testImplementation(libs.compose.ui)
}

publishing.publications.create<MavenPublication>("jar") {
    artifactId = "ski-compose-render-desktop"
    from(components["java"])
}
