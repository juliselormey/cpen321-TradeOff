package com.example.cpen321application.e2e

import androidx.compose.ui.test.*
import org.junit.Assert.*
import org.junit.Test

/** Market/limit SELL with independent real BUY preparation and actual share reservation. */
class SellSharesE2ETest : TradingE2ESupport() {
    @Test fun rejectsInvalidMarketSellQuantityWithoutWrites() {
        quote(); openTrade()
        val funded = buyShares(4)
        chooseOrder("MARKET")
        assertInvalidMarketSellQuantity()
        assertEquals(funded, snapshot())
    }

    @Test fun partialMarketSellCreditsProceeds() {
        quote(); openTrade()
        val funded = buyShares(4)
        // Success: partial market SELL creates exactly one sale and adds its real proceeds.
        quantity("1")
        submitFilledOrder("SELL")
        val partial = snapshot()
        assertFilled(funded, partial, "SELL", 1)
        assertEquals(3.0, partial.holdings.single().quantity, 0.0001)
        assertTrue(partial.pendingOrders.isEmpty())
    }

    @Test fun rejectsInvalidLimitSellPriceWithoutWrites() {
        quote(); openTrade()
        val partial = buyShares(4)
        // Failures: an invalid limit price blocks a limit SELL.
        chooseOrder("LIMIT"); quantity("2"); limit("")
        compose.onNodeWithText("SELL").performScrollTo().assertIsNotEnabled()
        limit("0")
        compose.onNodeWithText("Please enter a valid limit price greater than 0.").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("SELL").assertIsNotEnabled()
        assertEquals(partial, snapshot())
    }

    @Test fun pendingLimitSellReservesSharesAndBlocksOverselling() {
        quote(); openTrade()
        val partial = buyShares(4)
        // Success: distant limit SELL reserves two shares, without cash or history changes.
        val order = pending("SELL", 2)
        val reserved = snapshot()
        assertEquals(partial.cashBalance, reserved.cashBalance, 0.0001)
        assertEquals(partial.holdings, reserved.holdings)
        assertEquals(partial.recentTrades, reserved.recentTrades)
        assertEquals(2.0, position().availableQuantity, 0.0001)
        assertOrderStatus(order.id, "PENDING")
    }

    @Test fun reservedSharesCannotBeSoldAgain() {
        quote(); openTrade()
        buyShares(4)
        pending("SELL", 2)
        val reserved = snapshot()
        // Four shares are owned; only two are available after reserving two.
        chooseOrder("MARKET"); quantity("3")
        compose.onNodeWithText("Cannot Sell: Insufficient available shares", substring = true).performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("SELL").performScrollTo().assertIsNotEnabled()
        assertEquals(reserved, snapshot())
    }

    @Test fun executableLimitSellFillsAtOrAboveLimit() {
        quote(); openTrade()
        buyShares(4)
        // Submit an independently prepared immediately executable limit sale.
        chooseOrder("LIMIT"); quantity("1"); limit("0.01")
        val beforeLimit = snapshot()
        submitFilledOrder("SELL")
        val limitFilled = snapshot()
        val sale = assertFilled(beforeLimit, limitFilled, "SELL", 1)
        assertTrue(sale.pricePerShare >= 0.01)
        assertTrue(limitFilled.pendingOrders.isEmpty())
    }

    @Test fun fullMarketSellRemovesHoldingAndPersists() {
        quote(); openTrade()
        val limitFilled = buyShares(4)
        // Sell all four independently prepared shares.
        chooseOrder("MARKET"); quantity("4")
        submitFilledOrder("SELL")
        val closed = snapshot()
        assertFilled(limitFilled, closed, "SELL", 4)
        assertTrue(closed.holdings.isEmpty())
        assertEquals(0.0, position().ownedQuantity, 0.0001)
        assertEquals(0.0, position().availableQuantity, 0.0001)
        assertTrue(closed.pendingOrders.isEmpty())
        assertEquals(1, closed.recentTrades.count { it.type == "SELL" })
        compose.onNodeWithText(money(closed.cashBalance)).performScrollTo().assertIsDisplayed()

        // Portfolio and reopen: actual SELL entries persist and the holding is gone.
        showPortfolio()
        portfolioNode(hasText("Sold MSFT"))
        assertEquals(closed, snapshot())
        compose.onNodeWithTag("holding-MSFT").assertDoesNotExist()
        compose.activityRule.scenario.recreate(); openTrade()
        compose.waitUntil(30_000) { compose.onAllNodesWithText(money(closed.cashBalance)).fetchSemanticsNodes().isNotEmpty() }
        assertEquals(closed, snapshot())
    }

    private fun assertInvalidMarketSellQuantity() {
        quantity("")
        compose.onNodeWithText("SELL").performScrollTo().assertIsNotEnabled()
        quantity("0")
        compose.onNodeWithText("Please enter a valid quantity greater than 0.").performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("SELL").assertIsNotEnabled()
        quantity("5")
        compose.onNodeWithText("Cannot Sell: Insufficient available shares", substring = true).performScrollTo().assertIsDisplayed()
        compose.onNodeWithText("SELL").performScrollTo().assertIsNotEnabled()
    }
}
