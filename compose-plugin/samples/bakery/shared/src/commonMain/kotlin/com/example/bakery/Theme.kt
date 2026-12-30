package com.example.bakery

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

private val Light = lightColorScheme(primary = Color(0xFF9A4B12), secondaryContainer = Color(0xFFFFDCC2), surface = Color(0xFFFFF8F3), background = Color(0xFFFFF8F3), surfaceContainerLow = Color.White)
private val Dark = darkColorScheme(primary = Color(0xFFFFB782), onPrimary = Color(0xFF4F2500), secondaryContainer = Color(0xFF5C3A20), surface = Color(0xFF1B120C), background = Color(0xFF1B120C), surfaceContainerLow = Color(0xFF281C14))

@Composable
fun BakeryTheme(content: @Composable () -> Unit) = MaterialTheme(if (isSystemInDarkTheme()) Dark else Light, content = content)
