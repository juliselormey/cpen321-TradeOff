package com.example.cpen321application.ui.market.data

import com.google.gson.Gson
import com.google.gson.JsonParseException
import java.io.IOException
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.buffer
import kotlinx.coroutines.flow.callbackFlow
import okhttp3.Request
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener

data class MarketSnapshot(
    val type: String,
    val revision: Long,
    val checkedAt: String,
    val stocks: List<MarketStock>,
)

private fun MarketSnapshot.hasValidStocks(): Boolean {
    // Gson can deserialize missing lists or null entries despite Kotlin's model types.
    val decodedStocks: List<MarketStock?>? = stocks
    if (decodedStocks == null) return false
    return decodedStocks.any { it?.ticker == "AAPL" } &&
        decodedStocks.all { it != null && !it.ticker.isNullOrBlank() && !it.status.isNullOrBlank() }
}

class MarketStream(private val client: WebSocket.Factory, private val url: String) {
    fun snapshots() = callbackFlow {
        val gson = Gson()
        var latestRevision = -1L
        val socket = client.newWebSocket(Request.Builder().url(url).build(), object : WebSocketListener() {
            override fun onMessage(webSocket: WebSocket, text: String) {
                val snapshot: MarketSnapshot? = try {
                    gson.fromJson(text, MarketSnapshot::class.java)
                } catch (error: JsonParseException) {
                    close(IOException("Could not read live market data", error))
                    return
                }
                if (snapshot?.type != "market.snapshot" || !snapshot.hasValidStocks()) {
                    close(IOException("Could not read live market data"))
                    return
                }
                if (snapshot.revision >= latestRevision) {
                    latestRevision = snapshot.revision
                    trySend(snapshot)
                }
            }

            override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {
                response?.close()
                close(IOException("Market connection lost", t))
            }

            override fun onClosing(webSocket: WebSocket, code: Int, reason: String) {
                webSocket.close(code, reason)
                close(IOException("Market connection closed"))
            }

            override fun onClosed(webSocket: WebSocket, code: Int, reason: String) {
                close(IOException("Market connection closed"))
            }
        })
        awaitClose { socket.cancel() }
    }.buffer(Channel.CONFLATED)
}
