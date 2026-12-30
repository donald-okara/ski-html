package com.example.bakery

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.material3.FilledTonalIconButton
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import com.example.bakery.res.Res
import com.example.bakery.res.fewer
import com.example.bakery.res.minus
import com.example.bakery.res.more
import com.example.bakery.res.plus
import org.jetbrains.compose.resources.painterResource
import org.jetbrains.compose.resources.stringResource
import ski.SkiDemo
import ski.SkiTouch

@Composable
fun AmountPicker(amount: Int, onChange: (Int) -> Unit, modifier: Modifier = Modifier) {
    Row(modifier, Arrangement.spacedBy(4.dp), Alignment.CenterVertically) {
        FilledTonalIconButton({ onChange(amount - 1) }, enabled = amount > 0) { Icon(painterResource(Res.drawable.minus), stringResource(Res.string.fewer)) }
        AnimatedContent(amount, transitionSpec = {
            val up = if (targetState > initialState) 1 else -1
            slideInVertically { it * up } togetherWith slideOutVertically { -it * up }
        }) { Text("$it", Modifier.widthIn(min = 36.dp), style = MaterialTheme.typography.titleLarge, textAlign = TextAlign.Center) }
        FilledTonalIconButton({ onChange(amount + 1) }) { Icon(painterResource(Res.drawable.plus), stringResource(Res.string.more)) }
    }
}

@Preview
@Composable
private fun AmountPickerPreview() = BakeryTheme { AmountPicker(2, onChange = {}) }

@SkiDemo(
    name = "amount-picker",
    title = "Amount picker",
    alt = "The number 2 between a minus button and a plus button",
    seconds = 4.0,
    touches = [
        SkiTouch(at = 0.8, text = "One more"),
        SkiTouch(at = 1.5, text = "One more"),
        SkiTouch(at = 2.6, text = "One fewer"),
    ],
)
@Composable
private fun AmountPickerDemo() = BakeryTheme {
    var amount by remember { mutableIntStateOf(2) }
    Surface { AmountPicker(amount, { amount = it }, Modifier.padding(20.dp)) }
}
