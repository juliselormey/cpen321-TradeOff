package com.example.cpen321application.util

import java.util.logging.Logger

/** Only fixed operation names, exception types and status numbers; never payloads or exception messages. */
internal object SafeDiagnostics {
    fun failure(operation: String, error: Throwable? = null, status: Int? = null) {
        Logger.getLogger("TradeOff").warning("$operation failed; kind=${error?.javaClass?.simpleName ?: "Response"}; status=${status ?: "none"}")
    }
}
