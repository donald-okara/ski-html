package com.example.bakery

import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import com.example.bakery.res.Res
import com.example.bakery.res.bun
import com.example.bakery.res.loaf
import com.example.bakery.res.note
import com.example.bakery.res.order
import com.example.bakery.res.ordered
import com.example.bakery.res.shop
import com.example.bakery.res.tart
import kotlinx.coroutines.launch
import org.jetbrains.compose.resources.DrawableResource
import org.jetbrains.compose.resources.painterResource
import org.jetbrains.compose.resources.stringResource
import ski.SkiDemo
import ski.SkiTouch

data class Bake(val name: String, val words: String, val picture: DrawableResource)

val sampleBakes = listOf(
    Bake("Country loaf", "Slow and crusty", Res.drawable.loaf),
    Bake("Cinnamon bun", "Still warm", Res.drawable.bun),
    Bake("Berry tart", "Only on Fridays", Res.drawable.tart),
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun OrderScreen(bakes: List<Bake>) {
    val amounts = remember { mutableStateMapOf<String, Int>() }
    var words by remember { mutableStateOf("") }
    val snackbar = remember { SnackbarHostState() }
    val scope = rememberCoroutineScope()
    val thanks = stringResource(Res.string.ordered)
    val total = amounts.values.sum()
    Scaffold(
        topBar = { TopAppBar({ Text(stringResource(Res.string.shop)) }) },
        snackbarHost = { SnackbarHost(snackbar) },
        bottomBar = {
            Button({ amounts.clear(); scope.launch { snackbar.showSnackbar(thanks) } }, Modifier.padding(horizontal = 16.dp).padding(bottom = 32.dp).fillMaxWidth().testTag("order"), enabled = total > 0) {
                Text(stringResource(Res.string.order) + if (total > 0) " ($total)" else "")
            }
        },
    ) { room ->
        LazyColumn(Modifier.padding(room).padding(horizontal = 16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            items(bakes) { bake ->
                Card(colors = CardDefaults.cardColors(MaterialTheme.colorScheme.surfaceContainerLow), elevation = CardDefaults.cardElevation(2.dp)) {
                    Row(Modifier.padding(12.dp), Arrangement.spacedBy(12.dp), Alignment.CenterVertically) {
                        Image(painterResource(bake.picture), null, Modifier.size(72.dp).clip(RoundedCornerShape(12.dp)))
                        Column(Modifier.weight(1f)) {
                            Text(bake.name, style = MaterialTheme.typography.titleMedium)
                            Text(bake.words, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                        AmountPicker(amounts[bake.name] ?: 0, { amounts[bake.name] = it }, Modifier.testTag(bake.name))
                    }
                }
            }
            item { OutlinedTextField(words, { words = it }, Modifier.fillMaxWidth().testTag("note"), label = { Text(stringResource(Res.string.note)) }) }
        }
    }
}

@Preview
@Composable
private fun OrderScreenPreview() = BakeryTheme { OrderScreen(sampleBakes) }

@SkiDemo(
    name = "order-screen",
    title = "Order bread",
    alt = "A phone screen called Morning bakes, with a loaf, a bun and a tart to order",
    fullScreen = true,
    seconds = 6.0,
    touches = [
        SkiTouch(at = 0.8, tag = "Cinnamon bun", path = [0.85, 0.5, 0.85, 0.5]),
        SkiTouch(at = 1.5, tag = "Berry tart", path = [0.85, 0.5, 0.85, 0.5]),
        SkiTouch(at = 2.6, tag = "order"),
    ],
)
@Composable
private fun OrderScreenDemo() = BakeryTheme { OrderScreen(sampleBakes) }
