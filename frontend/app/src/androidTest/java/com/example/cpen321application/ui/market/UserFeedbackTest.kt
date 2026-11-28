package com.example.cpen321application.ui.market

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.width
import androidx.compose.material3.MaterialTheme
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createComposeRule
import org.junit.Rule
import org.junit.Test

class UserFeedbackTest {
    @get:Rule val compose = createComposeRule()

    @Test fun narrowScreenKeepsReadableErrorAndWorkingRetry() {
        var retries = 0
        compose.setContent {
            MaterialTheme {
                Column(Modifier.width(280.dp)) {
                    ConnectionCard(MarketUiState(error = "Could not connect. Check your internet connection and try again.")) { retries++ }
                }
            }
        }
        compose.onNodeWithText("Could not connect. Check your internet connection and try again.").assertIsDisplayed()
        compose.onNodeWithText("Retry").assertIsDisplayed().performClick()
        compose.runOnIdle { org.junit.Assert.assertEquals(1, retries) }
        compose.onAllNodesWithText("backend", substring = true).assertCountEquals(0)
        compose.onAllNodesWithText("HTTP", substring = true).assertCountEquals(0)
    }
}
