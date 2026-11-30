# Testing

## 1. Change History

| **Change Date** | **Modified Sections**                   | **Rationale**                                                                                                    |
| --------------- | --------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| 2026-10-20 | Section 4: Front-end test specification | Describe simple user flows through the currently implemented screens and state the sample-data limitations. |
| 2026-11-03 | Section 2.1: Market API tests | Specify mocked and live integration tests for every Market HTTP interface. |
| 2026-11-03 | Section 4: Market E2E tests | Use deterministic market fixtures so the app-to-API flows run without MySQL or Alpaca credentials. |
| 2026-11-04 | Section 2.1: Renumbered Use Cases | Renumber use cases following the removal of delete account (UC-05 to UC-19). |
| 2026-11-25 | E2E command guide, feature grouping and test specifications | Group ten cases under Market/Trading/Portfolio, retain two extra formal Social cases, document per-case/feature/all commands, cleanup and verified coverage limits. |
| 2026-11-18 | Section 3: Non-functional testing | Replace template placeholders with NFR-1/2/3 tests, run instructions, measured results, evidence locations, and the stale-price production fix. |
| 2026-11-27 | Section 2: Backend tests | Expand endpoint traceability, fix integration and failure tests, record coverage, and run all backend suites in CI. |
| 2026-11-29 | everything | Updating to match current testing state and template structure in submission for M3 |

---

## 2. Back-end Test Specification: APIs

### 2.1. Locations of Back-end Tests and Instructions to Run Them

#### 2.1.1. Tests

| **Interface** | **Describe Group Location, No Mocks** | **Describe Group Location, With Mocks** | **Mocked Components** |
| --- | --- | --- | --- |
| **GET /health** | [`health.test.ts`](../backend/tests/no-mock/health.test.ts) | — | — |
| **POST /api/auth/google** | [`authGoogle.test.ts`](../backend/tests/no-mock/authGoogle.test.ts), [`auth.test.ts`](../backend/tests/no-mock/auth.test.ts) | [`authApi.test.ts`](../backend/tests/mock/authApi.test.ts), [`googleVerify.test.ts`](../backend/tests/mock/googleVerify.test.ts) | Google Authentication Service, database |
| **GET /api/auth/me** | [`auth.test.ts`](../backend/tests/no-mock/auth.test.ts) | [`dbFailures.test.ts`](../backend/tests/mock/dbFailures.test.ts) | Database |
| **POST /api/auth/me** | [`auth.test.ts`](../backend/tests/no-mock/auth.test.ts) | [`dbFailures.test.ts`](../backend/tests/mock/dbFailures.test.ts) | Database |
| **PATCH /api/auth/me** | [`auth.test.ts`](../backend/tests/no-mock/auth.test.ts) | [`dbFailures.test.ts`](../backend/tests/mock/dbFailures.test.ts) | Database |
| **DELETE /api/auth/me** | [`auth.test.ts`](../backend/tests/no-mock/auth.test.ts) | [`dbFailures.test.ts`](../backend/tests/mock/dbFailures.test.ts) | Database |
| **GET /api/auth/me/favorites** | [`favorites.test.ts`](../backend/tests/no-mock/favorites.test.ts) | [`dbFailures.test.ts`](../backend/tests/mock/dbFailures.test.ts), [`appErrors.test.ts`](../backend/tests/mock/appErrors.test.ts) | Database |
| **PUT /api/auth/me/favorites/:ticker** | [`favorites.test.ts`](../backend/tests/no-mock/favorites.test.ts) | [`dbFailures.test.ts`](../backend/tests/mock/dbFailures.test.ts) | Database |
| **DELETE /api/auth/me/favorites/:ticker** | [`favorites.test.ts`](../backend/tests/no-mock/favorites.test.ts) | [`dbFailures.test.ts`](../backend/tests/mock/dbFailures.test.ts) | Database |
| **GET /api/market/stocks** | [`market.test.ts`](../backend/tests/no-mock/market.test.ts) | [`marketApi.test.ts`](../backend/tests/mock/marketApi.test.ts), [`marketBatch.test.ts`](../backend/tests/mock/marketBatch.test.ts) | Alpaca Market Data API |
| **GET /api/market/stocks/:symbol** | [`market.test.ts`](../backend/tests/no-mock/market.test.ts) | [`marketApi.test.ts`](../backend/tests/mock/marketApi.test.ts), [`marketBatch.test.ts`](../backend/tests/mock/marketBatch.test.ts) | Alpaca Market Data API |
| **GET /api/market/stocks/:symbol/history** | [`market.test.ts`](../backend/tests/no-mock/market.test.ts) | [`marketApi.test.ts`](../backend/tests/mock/marketApi.test.ts), [`marketBatch.test.ts`](../backend/tests/mock/marketBatch.test.ts) | Alpaca Market Data API |
| **GET /api/friends** | [`friends.test.ts`](../backend/tests/no-mock/friends.test.ts) | [`dbFailures.test.ts`](../backend/tests/mock/dbFailures.test.ts) | Database |
| **GET /api/friends/requests** | [`friends.test.ts`](../backend/tests/no-mock/friends.test.ts) | [`dbFailures.test.ts`](../backend/tests/mock/dbFailures.test.ts) | Database |
| **GET /api/friends/leaderboard** | [`friends.test.ts`](../backend/tests/no-mock/friends.test.ts) | [`dbFailures.test.ts`](../backend/tests/mock/dbFailures.test.ts), [`priceFailures.test.ts`](../backend/tests/mock/priceFailures.test.ts) | Database, market data |
| **POST /api/friends/requests** | [`friends.test.ts`](../backend/tests/no-mock/friends.test.ts) | [`dbFailures.test.ts`](../backend/tests/mock/dbFailures.test.ts) | Database |
| **POST /api/friends/requests/:id/accept** | [`friends.test.ts`](../backend/tests/no-mock/friends.test.ts) | [`dbFailures.test.ts`](../backend/tests/mock/dbFailures.test.ts) | Database |
| **DELETE /api/friends/requests/:id** | [`friends.test.ts`](../backend/tests/no-mock/friends.test.ts) | [`dbFailures.test.ts`](../backend/tests/mock/dbFailures.test.ts) | Database |
| **DELETE /api/friends/:id** | [`friends.test.ts`](../backend/tests/no-mock/friends.test.ts) | [`dbFailures.test.ts`](../backend/tests/mock/dbFailures.test.ts) | Database |
| **PUT /api/notif/device** | [`notif.test.ts`](../backend/tests/no-mock/notif.test.ts) | [`dbFailures.test.ts`](../backend/tests/mock/dbFailures.test.ts), [`notifDelivery.test.ts`](../backend/tests/mock/notifDelivery.test.ts) | Database, Firebase Cloud Messaging |
| **DELETE /api/notif/device** | [`notif.test.ts`](../backend/tests/no-mock/notif.test.ts) | [`dbFailures.test.ts`](../backend/tests/mock/dbFailures.test.ts) | Database |
| **GET /api/trades/position/:ticker** | [`trades.test.ts`](../backend/tests/no-mock/trades.test.ts) | [`dbFailures.test.ts`](../backend/tests/mock/dbFailures.test.ts) | Database |
| **GET /api/trades/orders/pending** | [`trades.test.ts`](../backend/tests/no-mock/trades.test.ts) | [`dbFailures.test.ts`](../backend/tests/mock/dbFailures.test.ts) | Database |
| **POST /api/trades/execute/market** | [`trades.test.ts`](../backend/tests/no-mock/trades.test.ts), [`orders.test.ts`](../backend/tests/no-mock/orders.test.ts) | [`settlementFailures.test.ts`](../backend/tests/mock/settlementFailures.test.ts), [`dbFailures.test.ts`](../backend/tests/mock/dbFailures.test.ts) | Database, market data |
| **POST /api/trades/execute/limit** | [`trades.test.ts`](../backend/tests/no-mock/trades.test.ts), [`orders.test.ts`](../backend/tests/no-mock/orders.test.ts) | [`settlementFailures.test.ts`](../backend/tests/mock/settlementFailures.test.ts), [`dbFailures.test.ts`](../backend/tests/mock/dbFailures.test.ts) | Database, market data |
| **POST /api/trades/orders/:id/cancel** | [`trades.test.ts`](../backend/tests/no-mock/trades.test.ts) | [`dbFailures.test.ts`](../backend/tests/mock/dbFailures.test.ts) | Database |
| **GET /api/portfolio** | [`portfolio.test.ts`](../backend/tests/no-mock/portfolio.test.ts) | [`priceFailures.test.ts`](../backend/tests/mock/priceFailures.test.ts), [`dbFailures.test.ts`](../backend/tests/mock/dbFailures.test.ts) | Database, market data |
| **WS /api/friends/events** | [`friendEvents.test.ts`](../backend/tests/no-mock/friendEvents.test.ts) | [`friendEventsFailure.test.ts`](../backend/tests/mock/friendEventsFailure.test.ts) | — |
| **WS /api/market/events** | — | [`marketLive.test.ts`](../backend/tests/mock/marketLive.test.ts) | Alpaca Market Data API, database |

#### 2.1.2. Commit Hash Where Tests Run

`[Insert final tested commit SHA here]`

#### 2.1.3. Explanation on How to Run the Tests

1. **Clone the Repository**:

   ```bash
   git clone https://github.com/juliselormey/cpen321-TradeOff.git
   cd cpen321-TradeOff
   ```

2. **Install Backend Dependencies**:

   ```bash
   cd backend
   npm ci
   npx prisma generate
   ```

3. **Configure the Test Environment**:

   - Configure the backend environment variables according to the README.
   - Prepare a separate MySQL test database and apply the required Prisma migrations.
   - Configure valid Alpaca credentials for the live Market tests.
   - Do not use the production database for testing.

4. **Run Tests With Mocks**:

   ```bash
   npm run test:api:mock -- --runInBand
   ```

   These tests use controlled dependencies and do not require a running MySQL database or live Alpaca credentials.

5. **Run Tests Without Mocks**:

   ```bash
   npm run test:api:nomock
   ```

   These tests require the configured MySQL test database. Live Market tests require valid Alpaca credentials and are reported as skipped when credentials are absent.

6. **Run Non-Functional Requirement Tests**:

   ```bash
   npm run test:nfr
   ```

   These tests do not require a running backend, MySQL database, Android emulator, or live API credentials.

On Windows PowerShell, `npm.cmd` and `npx.cmd` may be used instead of `npm` and `npx`.

### 2.2. GitHub Actions Configuration Location

[`.github/workflows/backend.yml`](../.github/workflows/backend.yml)

### 2.3. Jest Coverage Report Screenshots With Mocks

[Insert final Jest coverage screenshot with mocks enabled]

### 2.4. Jest Coverage Report Screenshots Without Mocks

[Insert final Jest coverage screenshot without mocks]

---

## 3. Tests of Non-Functional Requirements

### 3.1. Test Locations in Git

| **Non-Functional Requirement** | **Location in Git** |
| --- | --- |
| **Response-Time Consistency (NFR-1)** | [`backend/tests/nfr/responseTime.test.ts`](../backend/tests/nfr/responseTime.test.ts) |
| **Concurrent-Load Efficiency (NFR-2)** | [`backend/tests/nfr/concurrentLoad.test.ts`](../backend/tests/nfr/concurrentLoad.test.ts) |
| **External-Service Reliability (NFR-3)** | [`backend/tests/nfr/providerRecovery.test.ts`](../backend/tests/nfr/providerRecovery.test.ts) |

### 3.2. Test Verification and Logs

- **Response-Time Consistency (NFR-1)**

  - **Verification:** The test warms the market-data cache and sends 100 sequential requests to each of the three Market API endpoints using Supertest, for a total of 300 measured requests. It verifies that the 95th-percentile response time for each endpoint is below 1000 ms and that every response is successful and contains usable data. The external provider is stubbed to prevent Alpaca latency from affecting measurements of cached request handling.

  - **Log Output**

    Recorded local measurements from 2026-11-19:

    | **Endpoint** | **Requests** | **p95 (ms)** | **Failed/Invalid Responses** |
    | --- | --- | --- | --- |
    | `/api/market/stocks` | 100 | 8.19 | 0 |
    | `/api/market/stocks/AAPL` | 100 | 1.69 | 0 |
    | `/api/market/stocks/AAPL/history` | 100 | 1.50 | 0 |

    All three endpoints satisfied the response-time requirement.

    Detailed timing evidence: `backend/reports/nfr/NFR-1.json`.

    ```
    [Insert final NFR-1 test execution logs]
    ```

- **Concurrent-Load Efficiency (NFR-2)**

  - **Verification:** The test starts 10 concurrent simulated users, each sending 30 requests across the three cached Market API endpoints, for a total of 300 requests. It verifies that each endpoint's 95th-percentile response time is below 1000 ms and that no responses fail or contain invalid data. Each simulated user waits for its own response while the other users continue sending requests.

  - **Log Output**

    Recorded local measurements from 2026-11-19:

    | **Endpoint** | **Requests** | **p95 (ms)** | **Failed/Invalid Responses** |
    | --- | --- | --- | --- |
    | `/api/market/stocks` | 100 | 36.19 | 0 |
    | `/api/market/stocks/AAPL` | 100 | 33.35 | 0 |
    | `/api/market/stocks/AAPL/history` | 100 | 33.34 | 0 |

    All three endpoints satisfied the concurrent-load requirement.

    Detailed timing evidence: `backend/reports/nfr/NFR-2.json`.

    ```
    [Insert final NFR-2 test execution logs]
    ```

- **External-Service Reliability (NFR-3)**

  - **Verification:** The test simulates Alpaca outages and verifies that previously retrieved market data is retained with `status: 'stale'`, while data that has never been retrieved is reported as `status: 'unavailable'`. It verifies that stale prices are rejected by trading and portfolio valuation, that provider retry delays are respected, and that fresh data is retrieved after recovery without restarting the application or backend.

    Jest's fake timers and a controlled provider allow the outage and recovery scenarios to be reproduced deterministically.

  - **Log Output**

    Following the production fix, all three NFR suites passed, with eight tests passed and no failures.

    Detailed execution evidence: `backend/reports/nfr/results.json`.

    ```
    [Insert final NFR-3 test execution logs]
    ```

---

## 4. Front-end Test Specification

### 4.1. Location in Git of Front-end Test Suite:

[`frontend/app/src/androidTest/java/com/example/cpen321application/e2e/`](../frontend/app/src/androidTest/java/com/example/cpen321application/e2e/)

### 4.2. Tests

- **Use Case: Browse Stocks**

  - **Expected Behaviors:**

    | **Scenario Steps** | **Test Case Steps** |
    | --- | --- |
    | 1. Actor opens the Market page. | Open Market with an existing authenticated session. |
    | 2. System retrieves the current stock list and quotes. | Retrieve the actual Market API response and verify 100 distinct catalog entries, valid quote statuses, and at least one available positive quote. |
    | 3. System displays each stock's name, ticker, logo, current price, and price change. | Verify each stock card contains the expected name, ticker, logo element, formatted price, and percentage change. |
    | 4. Actor scrolls through the available stocks. | Scroll through all 100 stock cards without using search shortcuts. |
    | Postconditions: No account data changes. | Compare account and Favorites data before and after browsing. |

  - **Test Logs:**

    Previous verification on Pixel 9 API 36: one test passed, no failures. All 100 stock cards were visited and account immutability checks passed.

    ```
    [Insert final Browse Stocks test execution logs]
    ```

- **Use Case: Search Stocks**

  - **Expected Behaviors:**

    | **Scenario Steps** | **Test Case Steps** |
    | --- | --- |
    | Actor opens the Market page. | Verify that the complete 100-stock catalog is loaded. |
    | Actor enters a ticker or company name. | Search using `AAPL`, `Microsoft`, `MSF`, and `Micro`. |
    | System displays matching stocks. | Compare displayed results against matching catalog entries and verify case-insensitive searching. |
    | No stocks match the search query. | Enter a nonexistent query and verify the empty result list and no-match message. |
    | Actor corrects the search query. | Replace the nonexistent query with `MSFT` and verify matching results return. |
    | Actor clears the search query. | Verify the complete catalog returns. |
    | Postconditions: No account data changes. | Compare account and Favorites data before and after searching. |

  - **Test Logs:**

    Previous verification: passed on Pixel 9 API 36 against the normal local backend.

    ```
    [Insert final Search Stocks test execution logs]
    ```

- **Use Case: View Stock Details**

  - **Expected Behaviors:**

    | **Scenario Steps** | **Test Case Steps** |
    | --- | --- |
    | Actor selects a stock. | Select an available stock from the Market page. |
    | System displays the stock's details. | Verify the ticker, company name, logo, positive current price, and price-change label. |
    | System displays the stock's price history. | Verify the default 1M chart and select the 1W and 1D periods. |
    | Actor examines historical prices. | Tap and drag across chart points and verify displayed prices and timestamps. |
    | System receives updated market data. | Wait for a new quote retrieval timestamp and verify that the selected chart period and inspected point remain unchanged. |
    | Actor selects another stock. | Return to Market, select another available stock, and verify that its details replace those of the previous stock. |
    | Postconditions: No account data changes. | Compare account and Favorites data before and after viewing. |

  - **Test Logs:**

    Previous verification: passed on Pixel 9 API 36 against the normal local backend.

    ```
    [Insert final View Stock Details test execution logs]
    ```

- **Use Case: Manage Favorite Stocks**

  - **Expected Behaviors:**

    | **Scenario Steps** | **Test Case Steps** |
    | --- | --- |
    | Trader adds a stock to Favorites. | Select the star on AAPL and verify that its selected state changes. |
    | Trader views Favorites. | Open Favorites and verify that AAPL is displayed and saved through the backend. |
    | Trader adds another stock. | Add MSFT and verify both stocks appear in Favorites. |
    | System receives updated market data. | Wait for a new Market snapshot and verify that the saved favorites remain unchanged. |
    | Trader removes a favorite stock. | Remove AAPL and verify that only MSFT remains in Favorites. |
    | Trader reopens the application. | Recreate the activity and verify that MSFT remains saved. |
    | Trader removes the remaining favorite. | Remove MSFT and verify the empty Favorites message. |
    | Postconditions: Favorites are saved without affecting trading data. | Verify the saved selection and unchanged account data, then restore the original Favorites set during cleanup. |

  - **Test Logs:**

    Previous verification: passed.

    ```
    [Insert final Manage Favorite Stocks test execution logs]
    ```

- **Use Case: Place Market Buy**

  - **Expected Behaviors:**

    | **Scenario Steps** | **Test Case Steps** |
    | --- | --- |
    | 1–4. Trader opens Trading, selects a stock, and chooses a market buy. | Search for MSFT, open its Trade screen, and select Market Order and Buy. Verify the current price and available cash are displayed. |
    | 5. Trader enters the number of shares. | Enter a valid purchase quantity. |
    | 8a–8a1. The quantity is invalid. | Enter blank or zero quantity, verify validation and disabled submission, and confirm account data remains unchanged. |
    | 8a2. Trader corrects the quantity. | Enter one share and verify BUY becomes enabled. |
    | 8b–8b1. Trader has insufficient virtual cash. | Enter an unaffordable quantity and verify the insufficient-funds message and disabled BUY button. |
    | 8b2. Trader corrects or cancels the order. | Return to Market without buying, verify no account changes, reopen Trade, and enter an affordable quantity. |
    | 6–8. Trader submits the order and the system validates it. | Submit a valid market buy through the UI using actual market data. |
    | 9–10. System executes and records the purchase. | Verify successful execution, exactly one BUY transaction, correct cash deduction, updated holdings, and no pending order. |
    | Postconditions: The purchase is persisted. | Reopen Trade and Portfolio and verify the saved balance, holdings, and transaction record. |

  - **Test Logs:**

    Previous verification: passed on Pixel 9 API 36 using the actual backend, database, and live Alpaca data.

    ```
    [Insert final Place Market Buy test execution logs]
    ```

- **Use Case: Place Limit Order**

  - **Expected Behaviors:**

    | **Scenario Steps** | **Test Case Steps** |
    | --- | --- |
    | Trader selects a stock and chooses a limit order. | Open MSFT on the Trade screen and select Limit Order and Buy. |
    | Trader enters an invalid quantity or limit price. | Enter blank or zero values and verify validation and disabled BUY. |
    | Trader has insufficient virtual cash. | Enter an unaffordable order and verify the balance blocker. |
    | Trader submits a limit order that cannot immediately execute. | Submit a BUY for two MSFT shares at a $1 limit price. |
    | System creates a pending order and reserves cash. | Verify PENDING status, a $2 cash reservation, unchanged holdings, and no completed transaction. |
    | Trader views the pending order. | Verify the order appears in Trade and Portfolio and remains present after recreating the activity. |
    | Trader submits an immediately executable limit order. | Cancel the preparation order and submit a one-share limit buy using a limit twice the observed market price. |
    | System executes the order. | Verify FILLED status, execution at or below the limit, correct cash and share updates, one completed BUY, and no remaining reservation. |

  - **Test Logs:**

    Previous verification: passed.

    ```
    [Insert final Place Limit Order test execution logs]
    ```

- **Use Case: Cancel Pending Orders**

  - **Expected Behaviors:**

    | **Scenario Steps** | **Test Case Steps** |
    | --- | --- |
    | Trader has a pending buy order. | Create a pending BUY through the Trading UI and verify the cash reservation. |
    | Trader cancels the pending buy order. | Select Cancel from Trade and verify CANCELLED status. |
    | System releases reserved cash. | Verify the exact reserved amount is returned and no holding or completed transaction is created. |
    | Trader has a pending sell order. | Buy two shares and create a pending SELL reserving one share. |
    | Trader cancels the pending sell order. | Open Portfolio and cancel the pending SELL. |
    | System releases reserved shares. | Verify available shares increase from one to two without changing owned shares, cash, or completed trades. |
    | Postconditions: Cancellation is persisted. | Reopen Trade and Portfolio and verify the cancelled orders do not return and no duplicate refund occurs. |

  - **Test Logs:**

    Previous verification: passed against the normal local backend, including both BUY and SELL cancellation scenarios.

    ```
    [Insert final Cancel Pending Orders test execution logs]
    ```

- **Use Case: Sell Shares**

  - **Expected Behaviors:**

    | **Scenario Steps** | **Test Case Steps** |
    | --- | --- |
    | Trader owns shares available to sell. | Prepare the account by purchasing four MSFT shares through the actual Trading UI. |
    | Trader enters an invalid or excessive quantity. | Enter blank, zero, and five shares. Verify submission is disabled and account data remains unchanged. |
    | Trader submits a market sell. | Sell one share and verify the recorded execution price, cash proceeds, remaining three shares, and completed SELL transaction. |
    | Trader enters an invalid limit price. | Enter blank or zero limit price and verify SELL is disabled. |
    | Trader submits a non-executable limit sell. | Submit a limit SELL for two shares at $1,000,000 and verify that the order remains pending. |
    | System reserves shares. | Verify three shares remain owned, one remains available, and no sale proceeds or completed trade are recorded. |
    | Trader attempts to sell reserved shares. | Attempt to market-sell two shares and verify submission is blocked. |
    | Trader submits an immediately executable limit sell. | Cancel the preparation order and submit a one-share limit sell at $0.01. Verify execution at or above the limit. |
    | Trader sells the remaining shares. | Market-sell the final two shares and verify zero remaining holdings, no pending orders, and three completed SELL transactions. |
    | Postconditions: Sales are persisted. | Reopen Trade and Portfolio and verify the final balance and transaction history. |

  - **Test Logs:**

    Previous verification: passed against the normal local backend using actual market prices.

    ```
    [Insert final Sell Shares test execution logs]
    ```

- **Use Case: View Portfolio**

  - **Expected Behaviors:**

    | **Scenario Steps** | **Test Case Steps** |
    | --- | --- |
    | 1–2. Trader opens Portfolio and the system retrieves account information. | Open Portfolio and wait for the actual account balance to load. |
    | 8. Trader owns no stocks. | Verify the empty-holdings message, $10,000 cash and total value, and zero profit or loss. |
    | Preparation of a funded portfolio. | Purchase two MSFT shares and create a pending BUY reserving $100 through the actual Trading UI. |
    | 3–4. System retrieves current prices and displays holdings. | Reopen Portfolio and verify the ticker, quantity, average cost, current price, and holding value against server data. |
    | 5. System displays portfolio value, allocation, and profit or loss. | Verify total value includes reserved cash, allocation values and percentages are correct, and profit or loss matches server data. |
    | 6–7. System displays pending orders and Trader reviews the portfolio. | Scroll to Pending Orders and verify the order side, ticker, quantity, limit price, and status. |
    | Postconditions: Viewing does not modify account data. | Compare account data before and after viewing and reopening Portfolio. |

  - **Test Logs:**

    Previous verification: passed.

    ```
    [Insert final View Portfolio test execution logs]
    ```

- **Use Case: View Transaction History**

  - **Expected Behaviors:**

    | **Scenario Steps** | **Test Case Steps** |
    | --- | --- |
    | Trader opens Portfolio with no completed transactions. | Reset the disposable account and verify no transaction records are displayed. |
    | Trader has completed transactions. | Prepare the account through the actual Trading UI by purchasing three MSFT shares and selling one. |
    | Trader also has pending and cancelled orders. | Create and cancel one limit BUY, then create another pending limit BUY. |
    | Trader views transaction history. | Open Portfolio and verify that only the two completed transactions appear, with SELL preceding BUY. |
    | System displays transaction details. | Verify ticker, direction, quantity, execution price, signed total, and date against stored transaction data. |
    | Trader reopens the application. | Verify the same transaction records remain present without duplicates. |
    | Postconditions: Viewing does not modify account data. | Compare accounts, positions, trades, orders, friendships, and Favorites before and after viewing. |

  - **Test Logs:**

    Previous verification: passed individually and as part of the two-case Portfolio runner.

    ```
    [Insert final View Transaction History test execution logs]
    ```

- **Use Case: Send Friend Request**

  - **Expected Behaviors:**

    | **Scenario Steps** | **Test Case Steps** |
    | --- | --- |
    | 1–3. Trader opens Social and views Friends. | Navigate to Friends and verify existing friends and pending requests are displayed. |
    | 4–6. Trader enters another user's username and submits a request. | Open Add Friend, enter a generated participant's actual username, and submit. |
    | 7–8. System validates the recipient and creates a pending request. | Verify exactly one additional PENDING relationship with the correct sender and recipient. |
    | 9. System displays the outgoing request. | Verify the confirmation and outgoing request, then reopen Friends and verify persistence. |
    | 7b–7b1. A friendship or pending request already exists. | Attempt to add an accepted friend and an existing pending recipient. Verify conflict errors and no duplicate relationships. |
    | 7c–7c2. Trader enters their own username. | Enter the signed-in user's username, verify self-add rejection, and cancel. |
    | Postconditions: Only the intended relationship is created. | Verify the new pending request and unchanged participant balances, positions, trades, and orders. |

  - **Test Logs:**

    Previous verification: one test passed with no failures, covering the listed scenarios.

    ```
    [Insert final Send Friend Request test execution logs]
    ```

- **Use Case: View Leaderboard**

  - **Expected Behaviors:**

    | **Scenario Steps** | **Test Case Steps** |
    | --- | --- |
    | 1–2. Trader opens Social and selects Leaderboard. | Navigate to the Leaderboard section. |
    | 9. Trader has no accepted friends. | Verify only the signed-in user's entry and the no-friends message are displayed. |
    | 3. System retrieves accepted friends and values their portfolios. | Prepare six accepted friends, one pending recipient, and one unrelated user. Verify only the signed-in user and accepted friends appear. |
    | 4–5. System displays rankings by total portfolio value. | Verify every displayed rank, name, portfolio value, and return against the actual backend response. |
    | 6–8. Trader selects percentage return. | Select Return %, verify the reordered rankings, then switch back and refresh. |
    | Postconditions: Viewing does not modify account data. | Compare all participant balances, holdings, trades, orders, and friendships before and after viewing and sorting. |

  - **Test Logs:**

    Previous verification: one test passed with no failures against the normal local backend and real database.

    ```
    [Insert final View Leaderboard test execution logs]
    ```
