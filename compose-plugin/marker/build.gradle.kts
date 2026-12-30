import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    alias(libs.plugins.kotlinMultiplatform)
}

// Two annotations and nothing else. It is made for every platform a Compose module may have, so that marking a demo
// never stops one of them from building.
kotlin {
    explicitApi()
    // Android uses the jvm one.
    jvm { compilerOptions { jvmTarget = JvmTarget.JVM_11 } }
    js { browser(); nodejs() }
    @OptIn(org.jetbrains.kotlin.gradle.ExperimentalWasmDsl::class)
    wasmJs { browser(); nodejs() }
    // Many apps still have iosX64 from an older template. Without it here, adding Ski would stop them from building.
    iosX64()
    iosArm64()
    iosSimulatorArm64()
    macosArm64()
}

// Kotlin lists one more file for each Apple target, "…-metadata.jar", for C code, and here it is empty. JitPack writes its
// name down wrong, and then an app for iPhones can't compile its shared code. Without the entry, Kotlin takes the library itself.
tasks.withType<GenerateModuleMetadata>().configureEach {
    val file = outputFile
    doLast {
        @Suppress("UNCHECKED_CAST")
        val module = groovy.json.JsonSlurper().parse(file.get().asFile) as MutableMap<String, Any>
        val variants = module["variants"] as List<Map<String, Any>>
        val good = variants.filterNot { variant -> (variant["files"] as? List<Map<String, Any>>).orEmpty().any { "${it["url"]}".endsWith("-metadata.jar") } }
        if (good.size < variants.size) file.get().asFile.writeText(groovy.json.JsonOutput.prettyPrint(groovy.json.JsonOutput.toJson(module + ("variants" to good))))
    }
}
