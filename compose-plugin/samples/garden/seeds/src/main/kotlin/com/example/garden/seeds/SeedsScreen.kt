package com.example.garden.seeds

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import ski.SkiDemo
import ski.SkiTouch

private val sampleSeeds = listOf("Sunflower", "Radish", "Poppy")

@Composable
private fun SeedsTheme(content: @Composable () -> Unit) =
    MaterialTheme(lightColorScheme(primary = Color(0xFF8A5A2B), surface = Color(0xFFFFFAF2), background = Color(0xFFFFFAF2)), content = content)

@Composable
fun SeedPacket(name: String, modifier: Modifier = Modifier) {
    var sown by remember { mutableStateOf(false) }
    Card(modifier.fillMaxWidth()) {
        Row(Modifier.padding(16.dp), Arrangement.spacedBy(14.dp), Alignment.CenterVertically) {
            Icon(painterResource(R.drawable.seed), null, Modifier.size(32.dp), tint = Color.Unspecified)
            Text(name, Modifier.weight(1f), style = MaterialTheme.typography.titleMedium)
            Button({ sown = true }, Modifier.testTag("sow-$name"), enabled = !sown) { Text(stringResource(if (sown) R.string.sown else R.string.sow)) }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SeedsScreen(seeds: List<String>) = Scaffold(topBar = { TopAppBar({ Text(stringResource(R.string.seeds)) }) }) { room ->
    Column(Modifier.padding(room).padding(horizontal = 16.dp), Arrangement.spacedBy(10.dp)) { for (seed in seeds) SeedPacket(seed) }
}

@SkiDemo(
    name = "seed-packet",
    title = "Seed packet",
    alt = "A packet of sunflower seeds with a Sow button",
    seconds = 2.0,
    touches = [SkiTouch(at = 0.6, tag = "sow-Sunflower")],
)
@Composable
private fun SeedPacketDemo() = SeedsTheme { Surface { SeedPacket(sampleSeeds[0], Modifier.padding(16.dp)) } }

@SkiDemo(
    name = "seeds-screen",
    title = "The seeds",
    alt = "A phone screen called Seeds, with three packets and a Sow button on each",
    fullScreen = true,
    seconds = 2.5,
    touches = [SkiTouch(at = 0.8, tag = "sow-Radish")],
)
@Composable
private fun SeedsScreenDemo() = SeedsTheme { SeedsScreen(sampleSeeds) }
