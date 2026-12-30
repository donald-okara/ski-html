package com.example.garden

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import ski.SkiDemo
import ski.SkiTouch

data class Plant(val name: String, val room: String, val water: Float)

val samplePlants = listOf(
    Plant("Fern", "Kitchen window", 0.2f),
    Plant("Aloe", "Desk", 0.9f),
    Plant("Basil", "Balcony", 0.1f),
    Plant("Monstera", "Living room", 0.7f),
    Plant("Mint", "Balcony", 0.3f),
)

@Composable
fun PlantCard(plant: Plant, onWater: () -> Unit, modifier: Modifier = Modifier) {
    val level by animateFloatAsState(plant.water, tween(900), label = "water")
    val happy = plant.water >= 0.5f
    Card(modifier.fillMaxWidth(), colors = CardDefaults.cardColors(MaterialTheme.colorScheme.surfaceContainerLow), elevation = CardDefaults.cardElevation(2.dp)) {
        Row(Modifier.padding(16.dp), horizontalArrangement = Arrangement.spacedBy(14.dp), verticalAlignment = Alignment.CenterVertically) {
            Box(Modifier.size(48.dp).background(Color(0xFFCDE9D5), CircleShape), Alignment.Center) {
                Icon(painterResource(R.drawable.leaf), null, Modifier.size(28.dp), tint = Color.Unspecified)
            }
            Column(Modifier.weight(1f), Arrangement.spacedBy(4.dp)) {
                Text(plant.name, style = MaterialTheme.typography.titleMedium)
                Text(plant.room, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                LinearProgressIndicator({ level }, Modifier.padding(top = 4.dp).fillMaxWidth())
            }
            Button(onWater, enabled = !happy) { Text(stringResource(if (happy) R.string.watered else R.string.water)) }
        }
    }
}

@Preview
@Composable
private fun PlantCardPreview() = GardenTheme { PlantCard(samplePlants[0], onWater = {}) }

@SkiDemo(
    name = "plant-card",
    title = "Plant card",
    alt = "A card for a fern in the kitchen, with a low water bar and a Water button",
    seconds = 3.0,
    touches = [SkiTouch(at = 0.8, text = "Water")],
)
@Composable
private fun PlantCardDemo() = GardenTheme {
    var plant by remember { mutableStateOf(samplePlants[0]) }
    Surface { PlantCard(plant, onWater = { plant = plant.copy(water = 1f) }, Modifier.padding(16.dp)) }
}
