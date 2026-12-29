@file:OptIn(ExperimentalWasmJsInterop::class)

import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.ExperimentalComposeUiApi
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.Density
import androidx.compose.ui.window.ComposeViewport
import org.jetbrains.compose.resources.ExperimentalResourceApi
import org.jetbrains.compose.resources.preloadFont
import ski.artifacts.Artifact
import ski.artifacts.artifacts

/** index.html puts these on the page: they pass messages to the slide. */
@JsFun("() => globalThis.skiReady()")
private external fun ready()

@JsFun("() => new URLSearchParams(location.search).get('demo') || ''")
private external fun wantedDemo(): String

@JsFun("() => new URL('fonts/', document.baseURI).href")
private external fun localFonts(): String

@OptIn(ExperimentalComposeUiApi::class)
fun main() {
    val name = wantedDemo()
    val artifact = artifacts.firstOrNull { it.name == name } ?: error("There is no Compose piece called \"$name\".")
    ComposeViewport(viewportContainerId = "piece", configure = { fontFallbackUrl = localFonts() }) { Piece(artifact) }
}

@OptIn(ExperimentalResourceApi::class)
@Composable
private fun Piece(artifact: Artifact) {
    val loaded = artifact.fonts.map { font ->
        val state by preloadFont(font)
        state != null
    }.all { it }
    if (!loaded) return

    BoxWithConstraints(Modifier.fillMaxSize()) {
        // Lay out at the designed width and scale, so every screen shows the same composition.
        val now = LocalDensity.current
        val scale = maxWidth.value / artifact.width
        CompositionLocalProvider(LocalDensity provides Density(now.density * scale, now.fontScale)) {
            artifact.content()
        }
    }
    // Two frames later the piece is on screen and takes input.
    LaunchedEffect(Unit) {
        withFrameNanos { }
        withFrameNanos { }
        ready()
    }
}
