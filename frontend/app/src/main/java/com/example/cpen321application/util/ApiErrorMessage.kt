package com.example.cpen321application.util

import com.google.gson.JsonParser
import com.google.gson.JsonParseException
import retrofit2.Response
import java.io.IOException

/** Never display an HTML proxy error, stack trace, or JSON envelope to the user. */
internal fun apiErrorMessage(response: Response<*>, fallback: String): String {
    SafeDiagnostics.failure("API request", status = response.code())
    when (response.code()) {
        401 -> return "Your session has expired. Please sign in again."
        403 -> return "This action is not allowed for your account."
        429 -> return "Too many requests. Please wait and try again."
    }
    if (response.code() !in listOf(400, 404, 409, 422)) return fallback
    return try {
        val json = JsonParser.parseString(response.errorBody()?.string() ?: return fallback)
        val error = if (json.isJsonObject) json.asJsonObject.get("error") else null
        if (error?.isJsonPrimitive == true && error.asJsonPrimitive.isString) {
            safeValidationMessage(error.asString.trim()) ?: fallback
        } else fallback
    } catch (_: JsonParseException) {
        fallback
    } catch (_: IOException) {
        fallback
    }
}

internal fun userErrorForStatus(status: Int, fallback: String): String = when (status) {
    401 -> "Your session has expired. Please sign in again."
    403 -> "This action is not allowed for your account."
    429 -> "Too many requests. Please wait and try again."
    else -> fallback
}

private fun safeValidationMessage(message: String): String? = when (message) {
    "Insufficient cash balance" -> "Insufficient cash balance"
    "Insufficient shares owned" -> "You do not have enough available shares. Reduce the quantity and try again."
    "Unsupported ticker" -> "This stock is unavailable for trading. Choose another stock."
    "Only pending orders can be cancelled" -> "This order can no longer be cancelled. Refresh to see its status."
    "Order not found" -> "This order could not be found. Refresh your orders and try again."
    "Quantity must be a positive number with at most 4 decimal places" -> "Enter a positive quantity with up to 4 decimal places."
    "Limit price is required for limit orders and must be positive with at most 4 decimal places" -> "Enter a positive limit price with up to 4 decimal places."
    else -> null
}
