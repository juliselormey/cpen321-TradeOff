package com.example.cpen321application.ui.market.data

import java.io.IOException

class MarketRepository(private val api: MarketApiService) {
    suspend fun loadStocks(): List<MarketStock> {
        val stocks = api.getStocks().stocks
        if (stocks.isEmpty() || stocks.none { it.ticker == "AAPL" }) {
            throw IOException("Invalid market response")
        }
        return stocks
    }
}
