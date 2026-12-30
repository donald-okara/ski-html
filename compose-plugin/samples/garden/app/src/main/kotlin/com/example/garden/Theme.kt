package com.example.garden

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

private val Light = lightColorScheme(primary = Color(0xFF2E7D4F), secondaryContainer = Color(0xFFCDE9D5), surface = Color(0xFFF7FBF5), background = Color(0xFFF7FBF5), surfaceContainerLow = Color(0xFFFFFFFF))
private val Dark = darkColorScheme(primary = Color(0xFF8FD6A8), onPrimary = Color(0xFF00391C), secondaryContainer = Color(0xFF24523A), surface = Color(0xFF101A14), background = Color(0xFF101A14), surfaceContainerLow = Color(0xFF1B2820))

@Composable
fun GardenTheme(content: @Composable () -> Unit) = MaterialTheme(if (isSystemInDarkTheme()) Dark else Light, content = content)
