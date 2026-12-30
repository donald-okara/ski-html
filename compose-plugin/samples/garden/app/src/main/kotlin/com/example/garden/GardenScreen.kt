package com.example.garden

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Button
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.launch
import ski.SkiDemo
import ski.SkiTouch

private enum class Show(val label: Int) { All(R.string.all), Thirsty(R.string.thirsty), Happy(R.string.happy) }

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun GardenScreen(start: List<Plant>) {
    var plants by remember { mutableStateOf(start) }
    var show by remember { mutableStateOf(Show.All) }
    var asking by remember { mutableStateOf<Plant?>(null) }
    Scaffold(topBar = { TopAppBar({ Text(stringResource(R.string.today)) }) }) { room ->
        Column(Modifier.padding(room).padding(horizontal = 16.dp), Arrangement.spacedBy(8.dp)) {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                for (it in Show.entries) FilterChip(show == it, { show = it }, { Text(stringResource(it.label)) }, Modifier.testTag("show-${it.name}"))
            }
            LazyColumn(Modifier.testTag("plants"), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                items(plants.filter { show == Show.All || (it.water >= 0.5f) == (show == Show.Happy) }, key = { it.name }) { plant ->
                    PlantCard(plant, onWater = { asking = plant }, Modifier.animateItem())
                }
            }
        }
    }
    asking?.let { plant ->
        val sheet = rememberModalBottomSheetState(skipPartiallyExpanded = true)
        val scope = rememberCoroutineScope()
        ModalBottomSheet({ asking = null }, sheetState = sheet) {
            Column(Modifier.padding(horizontal = 24.dp).padding(bottom = 24.dp).fillMaxWidth(), Arrangement.spacedBy(12.dp)) {
                Text(stringResource(R.string.sheet_title), style = MaterialTheme.typography.headlineSmall)
                Text(stringResource(R.string.sheet_text))
                Button(
                    {
                        plants = plants.map { if (it == plant) it.copy(water = 1f) else it }
                        scope.launch { sheet.hide(); asking = null }
                    },
                    Modifier.fillMaxWidth().testTag("done"),
                ) { Text(stringResource(R.string.done)) }
            }
        }
    }
}

@Preview
@Composable
private fun GardenScreenPreview() = GardenTheme { GardenScreen(samplePlants) }

@SkiDemo(
    name = "garden-screen",
    title = "The garden",
    alt = "A phone screen called Today, with five plants and how much water each one has",
    fullScreen = true,
    seconds = 6.0,
    touches = [
        SkiTouch(at = 0.8, tag = "show-Thirsty"),
        SkiTouch(at = 2.0, text = "Water"),
        SkiTouch(at = 3.6, tag = "done"),
    ],
)
@Composable
private fun GardenScreenDemo() = GardenTheme { GardenScreen(samplePlants) }

@SkiDemo(
    name = "garden-dark",
    title = "The garden at night",
    alt = "The same screen of plants with a dark theme, scrolled a little",
    fullScreen = true,
    seconds = 2.5,
    stillAt = 2.4,
    dark = true,
    touches = [SkiTouch(at = 0.5, tag = "plants", path = [0.5, 0.7, 0.5, 0.4], lasts = 0.4)],
)
@Composable
private fun GardenDarkDemo() = GardenTheme { GardenScreen(samplePlants + samplePlants.map { it.copy(name = "Small ${it.name.lowercase()}") }) }
