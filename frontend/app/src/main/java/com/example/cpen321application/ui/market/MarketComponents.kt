package com.example.cpen321application.ui.market

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

internal val Green: Color @Composable get() = MaterialTheme.colorScheme.primary
internal val Ink: Color @Composable get() = MaterialTheme.colorScheme.onSurface
internal val Muted: Color @Composable get() = MaterialTheme.colorScheme.onSurfaceVariant
internal val Red: Color @Composable get() = MaterialTheme.colorScheme.error

@Composable
internal fun MarketHeader() {
    Text("TradeOff", color = Green, fontWeight = FontWeight.Bold, fontSize = 15.sp)
    Text("Market", fontSize = 32.sp, fontWeight = FontWeight.Bold, color = Ink)
    Text("Explore stocks. Practice investing.", color = Muted, fontSize = 14.sp)
}

@Composable
internal fun SearchField(query: String, onQueryChange: (String) -> Unit) {
    OutlinedTextField(
        value = query, onValueChange = onQueryChange, singleLine = true,
        label = { Text("Search by company or ticker") },
        modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(14.dp),
    )
}

@Composable
internal fun FavoritesTabs(showFavorites: Boolean, onSelect: (Boolean) -> Unit) {
    TabRow(selectedTabIndex = if (showFavorites) 1 else 0) {
        Tab(selected = !showFavorites, onClick = { onSelect(false) }, text = { Text("Stocks") })
        Tab(selected = showFavorites, onClick = { onSelect(true) }, text = { Text("Favorites") })
    }
}

@Composable
internal fun FavoritesErrorRow(message: String, onRetry: () -> Unit) {
    Text(message, color = Red)
    TextButton(onClick = onRetry) { Text("Retry favorites") }
}

@Composable
internal fun MarketFooter() {
    Text(
        "Virtual investing • Prices and charts from Alpaca IEX.\nIEX is one exchange, not the full US market.",
        color = Muted, fontSize = 12.sp,
    )
}

internal fun emptyMessage(showFavorites: Boolean, favorites: FavoritesUi): String? = when {
    showFavorites && !favorites.signedIn -> "Sign in to save your favorite stocks."
    showFavorites && favorites.busy -> "Loading favorites…"
    showFavorites && favorites.error != null -> null
    showFavorites && favorites.tickers.isEmpty() -> "Tap a star in Stocks to add a favorite."
    showFavorites -> "No favorites match your search."
    else -> "No stocks match your search."
}

@Composable
internal fun ConnectionCard(state: MarketUiState, onRetry: () -> Unit) {
    val unavailable = state.stocks.any { it.status != "ok" }
    val message = state.error ?: if (unavailable && state.checkedAt != null)
        "Some prices are unavailable right now. Please try again shortly." else null
    if (message == null && !state.refreshing && state.checkedAt == null) {
        Text("Loading prices…", color = Muted)
        return
    }
    Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        if (state.refreshing) LinearProgressIndicator(Modifier.fillMaxWidth())
        if (message != null) {
            Text(message, color = Red)
            TextButton(onClick = onRetry, enabled = !state.refreshing) { Text("Retry") }
        }
        state.checkedAt?.let {
            Text("Updated ${formatMarketTime(it)}", color = Muted, fontSize = 12.sp,
                modifier = Modifier.testTag("market-checked-at"))
        }
    }
}
