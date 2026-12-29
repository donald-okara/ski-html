package demos.listdetail

import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Surface
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import ski.artifacts.Artifact
import ski.artifacts.Script
import ski.artifacts.Tap

/**
 * The example piece: an inbox that shows one pane or two, in a window you can resize.
 * The other files in this folder are an ordinary Compose app; only this one knows about slides.
 */
val listDetail = Artifact(
    name = "list-detail",
    title = "List-detail in a window you can resize",
    alt = "An inbox app in a tablet-sized window: the list of messages on the left, the open message on the right.",
    width = 1280,
    height = 616,
    fonts = with(Resources.Font) { listOf(GOOGLE_SANS_EXTRA_LIGHT, GOOGLE_SANS_BOLD, GOOGLE_SANS_FLEX_EXTRA_BOLD) },
    script = Script(
        seconds = 12f,
        stillAt = 6.4f,
        taps = listOf(
            Tap(1.0f, 150f, 282f), // open a message on a phone
            Tap(3.0f, 228f, 40f), // Tablet
            Tap(5.0f, 190f, 220f), // another message, now beside the list
            Tap(7.0f, 311f, 40f), // Laptop
            Tap(9.2f, 53f, 40f), // back to Phone: still open
        ),
    ),
) {
    AppTheme(darkTheme = true) {
        Surface(Modifier.fillMaxSize()) {
            PlaygroundWindowFrame(Modifier.fillMaxSize().padding(16.dp)) {
                PlaygroundApp(PlaygroundStage.ListDetail)
            }
        }
    }
}
