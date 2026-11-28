package com.example.cpen321application.util

import okhttp3.MediaType.Companion.toMediaType
import okhttp3.ResponseBody.Companion.toResponseBody
import org.junit.Assert.*
import org.junit.Test
import retrofit2.Response

class ApiErrorMessageTest {
    private fun error(code: Int, body: String) = Response.error<Unit>(code, body.toResponseBody("application/json".toMediaType()))

    @Test fun extractsReadableValidationMessage() {
        assertEquals("Insufficient cash balance", apiErrorMessage(error(400, """{"error":"Insufficient cash balance"}"""), "Try again"))
    }
    @Test fun hidesHtmlMalformedBodiesAndServerInternals() {
        listOf("<html>proxy error</html>", "not JSON", "{}", """{"error":123}""").forEach {
            assertEquals("Try again", apiErrorMessage(error(400, it), "Try again"))
        }
        assertEquals("Try again", apiErrorMessage(error(500, """{"error":"SQL stack trace"}"""), "Try again"))
    }
    @Test fun expiredSessionHasAnActionableMessage() {
        assertTrue(apiErrorMessage(error(401, "{}"), "Try again").contains("sign in again"))
    }

    @Test fun unknownErrorsNeverExposeInternalDetails() {
        val sensitive = "SQL failure Authorization Bearer secret-token password=private"
        assertEquals("Try again", apiErrorMessage(error(400, "{\"error\":\"$sensitive\"}"), "Try again"))
    }

    @Test fun diagnosticsExcludeExceptionMessagesAndPayloads() {
        val logger = java.util.logging.Logger.getLogger("TradeOff")
        val records = mutableListOf<String>()
        val handler = object : java.util.logging.Handler() {
            override fun publish(record: java.util.logging.LogRecord) { records.add(record.message) }
            override fun flush() {}
            override fun close() {}
        }
        logger.addHandler(handler)
        try {
            SafeDiagnostics.failure("Request", java.io.IOException("Bearer secret-token password=private"), 503)
            assertTrue(records.any { it.contains("IOException") && it.contains("503") })
            assertFalse(records.any { it.contains("secret-token") || it.contains("password") })
        } finally { logger.removeHandler(handler) }
    }
}
