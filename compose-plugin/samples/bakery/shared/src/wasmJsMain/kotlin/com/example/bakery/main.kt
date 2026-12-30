package com.example.bakery

import androidx.compose.ui.ExperimentalComposeUiApi
import androidx.compose.ui.window.ComposeViewport

/** The bakery's own web app. Ski leaves it as it is. */
@OptIn(ExperimentalComposeUiApi::class)
fun main() = ComposeViewport { BakeryTheme { OrderScreen(sampleBakes) } }
