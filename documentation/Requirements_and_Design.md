# Requirements and Design

## 1. Change History

| **Change Date** | **Modified Sections**                                                              | **Rationale**                                  |
| --------------- | ---------------------------------------------------------------------------------- | ---------------------------------------------- |
| 2026-10-19      | Project description, documented features, actors, use cases, and high-level design | Filling out the sections for submission to CP1 |
| 2026-11-01      | Everything concerning requirements, features, use cases, components, interfaces and the like (2.0, 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7) | Filling out the sections for submission to CP2 |
| 2026-11-03      | Continuation of changes on 2026-11-01 (3.2, 3.4, 3.5, 4.1, 4.3, 4.4, 4.5, 4.6, 4.7) | In response to CP2 submission, backend changes, and TA feedback |
| 2026-11-25 | Sections 3.1, 3.2, 3.4 and 4: Market Favorites | Document the implemented per-user Favorites use case, current Market detail diagram and authenticated persistence interfaces; retain the five formal specifications. |
| 2026-11-18 | Section 4.7: NFR design | Align the implemented concurrent workload, freshness enforcement, and testing-document reference. |
| 2026-11-29      | Catchup with repository (2.0, 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7) | Rewriting sections for submission to M3 |
| 2026-11-30 | Sections 3.4 and 4.1: implemented interfaces | Align status values, response fields, profile input, social error handling, valuation calls, and use-case references with the current backend. |

| 2026-12-01 | Sections 3 and 4 | Clarify backend-only deletion, add notifications, correct component boundaries, document NFR rationale and retry eligibility, and redraw diagrams with explicit dependency direction. |

---

## 2. Project Description

*TradeOff* is a competitive virtual investing game, which lets users trade stocks with virtual money, build portfolios, and compete against friends using real market data. It is intended for students, young adults, investing beginners, and friends who want to get a feel for the stock market and compare their results. Investing can feel complicated, risky, and intimidating; TradeOff turns that practice into an interactive game where users can experiment with strategies and learn without risking real money.

Users can practice virtual stock trading using virtual funds, and in real-time see the effects of the market, holding changes, and profits/losses. Real-time portfolio information and leaderboards help users track investments and compare performance between themselves, or against friends. The central technical challenge is representing real stock-market behavior in a playable virtual trading system while keeping market prices and portfolio values updated together.

---

## 3. Requirements Specification

### **3.1. List of Features**

1. **Authentication** - Registration and signins happen through the Google authentication service, which then links to a personal virtual trading account and profile-specific settings (such as editing account info, app preferences, signing out).
2. **Market** - Live market information retrieved from the Alpaca Market Data API, including browsing and searching stocks, viewing current stock prices, price changes, and historical prices. Authenticated Traders can also add/remove stocks from their Favorites.
3. **Trading** - People can buy or sell shares using virtual money through a trading system, which governs validating funds and shares, updating account balances and stock positions, and recording transactions completed.
4. **Portfolio** - View your personal virtual investment portfolio through its respective screen, including available cash, held stocks, total portfolio value, allocation of assets, profits and losses, and transaction history.
5. **Social** - People can send, cancel, accept and decline friend requests between other users, and compare statistics with accepted friends, displaying rankings that can be sorted in a leaderboard.

6. **Notifications** - Register the signed-in device and receive push notifications for friend requests, accepted requests, and filled limit orders.

### **3.2. Use Case Diagram**

```mermaid
flowchart LR
  Guest[Guest]
  Trader[Trader]
  Google[Google Authentication]
  Alpaca[Alpaca quotes and historical bars]
  FCM[Firebase Cloud Messaging]
  subgraph App[TradeOff use cases]
    UC1(["UC-01: Sign Up"])
    UC2(["UC-02: Sign In"])
    UC3(["UC-03: Sign Out"])
    UC4(["UC-04: Manage Profile"])
    UC5(["UC-05: Browse Stocks"])
    UC6(["UC-06: Search Stocks"])
    UC7(["UC-07: View Stock Details"])
    UC8(["UC-08: Manage Favorite Stocks"])
    UC9(["UC-09: Place Market Buy"])
    UC10(["UC-10: Place Limit Order"])
    UC11(["UC-11: Cancel Pending Orders"])
    UC12(["UC-12: Sell Shares"])
    UC13(["UC-13: View Portfolio"])
    UC14(["UC-14: View Transaction History"])
    UC15(["UC-15: Send Friend Request"])
    UC16(["UC-16: Accept Friend Request"])
    UC17(["UC-17: Decline Friend Request"])
    UC18(["UC-18: Cancel Friend Request"])
    UC19(["UC-19: Remove Friend"])
    UC20(["UC-20: View Leaderboard"])
    UC21(["UC-21: Receive Notifications"])
  end
  Trader --- UC3
  Trader --- UC4
  Trader --- UC5
  Trader --- UC6
  Trader --- UC7
  Trader --- UC8
  Trader --- UC9
  Trader --- UC10
  Trader --- UC11
  Trader --- UC12
  Trader --- UC13
  Trader --- UC14
  Trader --- UC15
  Trader --- UC16
  Trader --- UC17
  Trader --- UC18
  Trader --- UC19
  Trader --- UC20
  Trader --- UC21
  Guest --- UC1
  Guest --- UC2
  Guest --- UC5
  Guest --- UC6
  Google --- UC1
  Google --- UC2
  Alpaca --- UC5
  Alpaca --- UC7
  FCM --- UC21
```

### **3.3. Actors Description**

1. **[primary] Guest (unauthenticated user)** - Can browse and search Market data without a session. Opening protected stock details/trading, using a favorite star or opening Favorites prompts sign-in.
2.  **[primary] Trader (authenticated user)** - One who has a TradeOff account. They can thus act on market data, execute trading, use social features, have a logged history viewable by portfolio, among other app capabilities.
3. **[secondary] Google Authentication Service**: Provides account authentication, specifically the verification of TradeOff accounts by linking them to certain Google accounts.
4. **[secondary] Alpaca Market Data API**: Provides IEX stock quotes and snapshots, plus historical daily price bars used in charts, virtual trading, and portfolio valuation.
5. **[secondary] Firebase Cloud Messaging** - Delivers push notifications to Traders when friend requests are received or accepted, or when pending limit orders are filled.

### **3.4. Use Case Description**

1. **[authentication] Sign Up** - A new user authenticates through the Google Sign-in Interface. TradeOff creates a new account linked to that Google account, with starting virtual cash.
2. **[authentication] Sign In** - A returning user authenticates through the Google Authentication Service and is signed in to their existing linked TradeOff account.
3. **[authentication] Sign Out** - A signed-in user ends their session, and TradeOff returns them to an unauthenticated state.
4. **[authentication] Manage Profile** - A signed-in user views and edits their profile name and username. TradeOff saves the changes.
5. **[market] Browse Stocks** - View the list of available stocks and their current market information.
6. **[market] Search Stocks** - Enter a company name or ticker symbol into the search bar to filter the stock list. TradeOff shows the matching stocks.
7. **[market] View Stock Details** - Select a stock to view its latest quote and price history chart.
8. **[market] Manage Favorite Stocks** - An authenticated Trader adds or removes stocks using the star on a Market card, so it's viewable in the Favorites tab.
9. **[trading] Place Market Buy** - Select a stock and a number of shares, and buy at the current market price using virtual funds. TradeOff updates the user’s cash and shares and records the trade.
10. **[trading] Place Limit Order** - Select a stock, a number of shares, and a limit price. If the limit allows an immediate fill, TradeOff completes the purchase; otherwise TradeOff creates a pending order and reserves the required cash.
11. **[trading] Cancel Pending Orders** - Cancel a pending limit order. TradeOff retains it with status `CANCELLED` and releases its cash or share reservation.
12. **[trading] Sell Shares** -  Select an owned stock and a number of shares up to the amount available, and sell at the market price or a limit price. TradeOff updates the user’s cash and shares and records the trade.
13. **[portfolio] View Portfolio** - View cash balance, stock holdings, total value, asset allocation, profit and loss, and pending orders on the Portfolio page.
14. **[portfolio] View Transaction History** - View the list of the user’s completed trades.
15. **[social] Send Friend Request** - Send a friend request to another TradeOff user by their unique username. TradeOff creates a pending request.
16. **[social] Accept Friend Request** - Accept an incoming pending request. TradeOff creates the friendship and updates both users’ lists.
17. **[social] Decline Friend Request** - Decline an incoming pending request. TradeOff removes the request.
18. **[social] Cancel Friend Request** - Cancel a request the user sent that is still pending. TradeOff removes the request.
19. **[social] Remove Friend** - Remove an existing friend from the friend list. TradeOff removes the friendship for both users.
20. **[social] View Leaderboard** - View a ranking of the user and their accepted friends by total portfolio value or percentage return, and reorder it by either criterion.

21. **[notifications] Receive Notifications** - A signed-in Trader's device registers for notifications. Firebase delivers notifications when a friend request arrives, a request is accepted, or a pending limit order fills. Delivery requires notification permission, a registered device, and connectivity; sign-out unregisters the device.

**Account deletion scope:** `DELETE /api/auth/me` is a backend-only authenticated
capability. Android does not expose account deletion, and it is intentionally
excluded from the user-facing use cases and diagram.

### **3.5. Formal Use Case Specifications (5 Most Major Use Cases)**

<a name="fucs1"></a>

1. **Browse Stocks (UC-05)**
    - Description: View the list of available stocks and their current market information.
    - Primary Actor(s): Guest, Trader
    - Preconditions:
        - Actor(s) are allowed to open the Market page
    - Postconditions:
        - Actor(s) have viewed the available stocks and their market information
        - No changes have been made to any account data
    - Main Success Scenario:
        - (1) Actor opens the Market page
        - (2) System retrieves the current stock list and quotes
        - (3) System displays each stock's name, ticker, logo, current price, and price change
        - (4) Actor scrolls through the available stocks
    - Some Failure Scenarios:
        - (2a) A stock's quote cannot be retrieved or refreshed.
            - (2a1) If a previous quote exists, the system retains it and marks that stock's `status` as `stale`; if no quote exists, the system marks that stock's `status` as `unavailable`
            - (2a2) The system returns the stock list with the status of each stock, and the app indicates which stock data is stale or unavailable while continuing to display the remaining stock information
            - (2a3) When the data becomes available again, the system refreshes the quote and changes that stock's `status` to `ok`

<a name="fucs2"></a>

2. **Place Market Buy (UC-09)**
    - Description: Select a stock and a number of shares, and buy at the current market price using virtual funds. User balance and shares are updated and the trade is recorded.
    - Primary Actor(s): Trader
    - Preconditions:
        - Trader is authenticated and has access to the Trading page
    - Postconditions:
        - Trader's virtual cash is reduced by the cost of the purchase, and their holding of the stock is increased by the purchased shares
        - The completed purchase is recorded in the Trader's transaction history
    - Main Success Scenario:
        - (1) Trader opens the Trading page
        - (2) Trader selects a stock to trade
        - (3) System displays the selected stock, its current price, and the Trader's available cash
        - (4) Trader selects the Buy option and chooses a market order
        - (5) Trader enters the number of shares to purchase
        - (6) Trader submits the order
        - (7) System obtains the current price from market data
        - (8) System validates the quantity and verifies that the Trader has enough virtual cash
        - (9) System executes the purchase and updates the Trader's cash balance and stock holdings
        - (10) System records the transaction and displays the trade result
    - Some Failure Scenarios:
        - (7a) The current stock price cannot be retrieved.
            - (7a1) System rejects the order and informs the Trader that the stock price could not be retrieved
            - (7a2) Trader retries the order, returning to step 6, or cancels it
        - (8a) The quantity is invalid.
            - (8a1) System rejects the order and indicates that the entered quantity is invalid
            - (8a2) Trader corrects the quantity and returns to step 6, or cancels the order
        - (8b) Trader has insufficient virtual cash for the purchase.
            - (8b1) System rejects the order and informs the Trader of their available balance
            - (8b2) Trader reduces the quantity and returns to step 6, or cancels the order

<a name="fucs3"></a>

3. **View Portfolio (UC-13)**
    - Description: View cash balance, stock holdings, total value, asset allocation, profit and loss, and pending orders on the Portfolio page.
    - Primary Actor(s): Trader
    - Preconditions:
        - Trader is authenticated and has access to the Portfolio page
    - Postconditions:
        - Trader has viewed their portfolio information
        - No changes have been made to the Trader's cash balance or stock holdings
    - Main Success Scenario:
        - (1) Trader opens the Portfolio page
        - (2) System retrieves the Trader's cash balance, holdings, and pending orders
        - (3) System retrieves current prices for the stocks the Trader holds
        - (4) System displays the Trader's cash balance and each holding with its current value
        - (5) System displays the total portfolio value (including cash reserved for pending orders), asset allocation, and profit and loss
        - (6) System displays the Trader's pending orders
        - (7) Trader reviews their portfolio
        - (8) If the Trader owns no stocks, the holdings section is shown empty while the cash balance is still displayed
    - Some Failure Scenarios:
        - (3a) Current stock prices cannot be retrieved.
            - (3a1) System responds with an error, and the app displays a message that portfolio values could not be loaded
            - (3a2) Trader reloads the page
            - (3a3) System retries the request, returning to step 2

<a name="fucs4"></a>

4. **Send Friend Request (UC-15)**
    - Description: Send a friend request to another TradeOff user by their unique username. TradeOff creates a pending request.
    - Primary Actor(s): Trader
    - Preconditions:
        - Trader is authenticated and has access to the Social page
    - Postconditions:
        - A pending friend request from the Trader to the other user exists
    - Main Success Scenario:
        - (1) Trader opens the Social page
        - (2) Trader selects the Friends section
        - (3) System displays the Trader's existing friends and pending friend requests
        - (4) Trader chooses to add a friend
        - (5) Trader enters the other user's username
        - (6) Trader submits the friend request
        - (7) System verifies that the user exists and that no request or friendship with them exists
        - (8) System creates a pending friend request
        - (9) System displays the request in the Trader's outgoing requests
    - Some Failure Scenarios:
        - (7a) No user has the entered username.
            - (7a1) System informs the Trader that the user could not be found
            - (7a2) Trader corrects the username and returns to step 6, or cancels
        - (7b) A pending request or friendship with that user already exists.
            - (7b1) System rejects the request and indicates the existing relationship
            - (7b2) Trader returns to the Friends section
        - (7c) The entered username is the Trader's own username.
            - (7c1) System rejects the request and indicates that a user cannot add themselves
            - (7c2) Trader corrects the username and returns to step 6, or cancels

<a name="fucs5"></a>

5. **View Leaderboard (UC-20)**
    - Description: View a ranking of the Trader and their accepted friends by total portfolio value or percentage return, and reorder it by either criterion.
    - Primary Actor(s): Trader
    - Preconditions:
        - Trader is authenticated and has access to the Social page
    - Postconditions:
        - Trader has viewed the leaderboard rankings
        - No changes have been made to any account data
    - Main Success Scenario:
        - (1) Trader opens the Social page
        - (2) Trader selects the Leaderboard section
        - (3) System retrieves the Trader and their accepted friends, and values their portfolios using current prices
        - (4) System displays the ranking by total portfolio value (the default)
        - (5) Trader examines the rankings
        - (6) Trader selects percentage return as the ranking criterion
        - (7) System reorders the leaderboard by the selected criterion
        - (8) Trader reviews the updated rankings
        - (9) If the Trader has no accepted friends, only the Trader's own entry is displayed
    - Some Failure Scenarios:
        - (3a) Leaderboard information cannot be retrieved (for example, current prices are unavailable).
            - (3a1) System responds with an error, and the app displays a message that the leaderboard could not be loaded, with a Retry button
            - (3a2) Trader presses Retry
            - (3a3) System retries the request, returning to step 3

### **3.6. Screen Mock-ups**

| **Prospective Market screen mockup** | **Prospective Portfolio screen mockup** |
| --- | --- |
| ![3.6-market-mockup](images/3.6-market-mockup.png) | ![3.6-portfolio-mockup](images/3.6-portfolio-mockup.png) |

### **3.7. Non-Functional Requirements**

<a name="nfr1"></a>

1. **Response-Time Consistency**
    - **Description**: When tested by a single user, at least 95% of requests to each of TradeOff's three Market API endpoints must complete within 1 second, measured over at least 100 requests per endpoint with the required data cached.
    - **Justification**: TradeOff supports multiple market-data operations, including stock browsing, individual stock lookup, and historical price retrieval. Measuring response times separately for each endpoint ensures that acceptable performance is maintained across these operations rather than allowing faster requests to conceal slower ones. The one-second target is motivated by [Jakob Nielsen’s response-time guidance](https://www.nngroup.com/articles/response-times-3-important-limits/), which associates roughly one second with uninterrupted interaction. Applying that guidance to cached backend latency is a project design choice; it is not a measured end-to-end UI guarantee. The 95% target is a project-selected service objective allowing up to 5% slower requests, not a threshold prescribed by that source. Measuring at least 100 requests per endpoint provides a reasonable sample for evaluating response-time consistency.

<a name="nfr2"></a>

2. **Concurrent-Load Efficiency**
    - **Description**: Under a workload of 10 simultaneous simulated users, at least 95% of cached Market API requests must complete within 1 second, with no requests failing due to server overload, measured over 100 requests per endpoint with response-time compliance evaluated separately for each endpoint.
    - **Justification**: TradeOff is a multi-user trading application, so its market-data service must remain responsive when users browse stocks simultaneously. The one-second limit follows the [Nielsen response-time guidance](https://www.nngroup.com/articles/response-times-3-important-limits/) discussed in NFR-1; the 95% objective is the same project-selected target, while 10 concurrent users defines a manageable initial workload for evaluating this project's shared backend rather than claiming production-scale capacity.

<a name="nfr3"></a>

3. **External-Service Reliability**
    - **Description**: When Alpaca is unavailable, TradeOff must preserve previously retrieved market data and report its freshness using the existing `status` field: `stale` when a previously retrieved quote or history cannot be refreshed, and `unavailable` when no successful data has been retrieved. Stale quotes must not be used for trading or portfolio valuation. After Alpaca becomes available again, TradeOff must retrieve fresh market data on the next eligible request after the provider retry delay, without restarting the application or backend.
    - **Justification**: TradeOff depends on Alpaca for market data, but a temporary provider outage should not erase information that was already retrieved. Status reporting lets users continue browsing while distinguishing current data from stale or unavailable data. After Alpaca becomes available again, TradeOff must retrieve fresh market data on the next eligible request following the provider retry delay (8 seconds for general outages, 60 seconds for authentication failures, and at least 60 seconds for rate limiting), without restarting the application or backend.

    - **Eligibility and cache lifetimes**: An eligible request or background refresh targets an expired/missing cache entry after both its retry deadline and any provider-wide cooldown have elapsed. Concurrent refreshes share existing in-flight work. Quote cache lifetime is 4 seconds; history cache lifetime is 60 seconds. The general failure retry cooldown is 8 seconds, distinct from either cache lifetime.

---

## 4. Designs Specification

### **4.1. Main Components**

API failures generally include an `error` string; Market unsupported-symbol responses also include `code: "UNKNOWN_SYMBOL"`. Successful 204 responses have no body. Protected endpoints enforce common 401 (missing/invalid/expired session) and 403 (banned account) checks. Market data responses distinguish between fresh, stale, and unavailable data using a per-stock status:
- **ok**: A successfully retrieved quote is within its 4-second cache lifetime.
- **stale**: A previously retrieved quote exists, but its cache lifetime has expired and the latest refresh attempt failed. The last-known quote may be displayed, but must not be used for trading or portfolio valuation.
- **unavailable**: No successful quote is available for the stock.
  The Market Service supports partial results when retrieving quotes for multiple stocks. If some stocks cannot be refreshed, the service retains their last-known quotes when available and returns the status of each stock alongside the available data. This allows the Market screen to display functioning stock information even when data for another stock is unavailable.

Individual stock-detail requests return the stock's available data and status when a current or stale quote exists. They return HTTP 503 when no quote is available. Operations that require a fresh quote, including trade execution and portfolio valuation, return HTTP 503 when a fresh quote cannot be retrieved. Stale quotes must never be treated as current prices for these operations.
1. **User Service**
   - **Purpose**: Verifies Google identities, creates and finds accounts, and manages profile data, account deletion and user-owned stock favorites.
   - **Rationale**: Centralizing identity gives every other component one consistent authenticated user id, and keeps Google-specific code in one place.
   - **Interfaces**:
      1. `POST /api/auth/google (idToken) → AuthResponse`
         - **Purpose**: Verifies the Google ID token, finds or creates the linked account (UC-01, UC-02), and issues a TradeOff JWT. Errors: 400 missing token, 401 invalid token. Sign-out (UC-03) has no endpoint: the app discards its token.
         - `AuthResponse { accessToken: string }`. Retrieve the profile separately; `UserProfile { id: string, email: string, displayName: string | null, username: string | null }`. Login also returns 403 for a banned account.
      2. `GET /api/auth/me (JWT) → { user: UserProfile }`
         - **Purpose**: Returns the signed-in user's profile. Error: 401. The legacy `POST /api/auth/me` remains supported and returns `{ user, account }`; it is not the profile-edit operation.
      3. `PATCH /api/auth/me (JWT, { displayName, username }) → { user: UserProfile }`
         - **Purpose**: Updates the profile (UC-04). Both fields are required: a trimmed display name of 1-60 characters and a username of 3-24 letters, digits, or underscores, stored lowercase. Extra fields are rejected. Errors: 400 invalid input, 409 username taken.
      4. `DELETE /api/auth/me (JWT) → 204`
         - **Purpose**: Backend-only account deletion; no Android UI is exposed.
      5. `verifyGoogleToken(idToken) → Promise<GoogleIdentity>` (User Service → Google Authentication Service)
         - **Purpose**: Validates a Google ID token and returns the verified identity.
      6. `GET /api/auth/me/favorites (JWT) → { tickers: string[] }`
         - **Purpose**: Returns only the authenticated user's saved tickers, alphabetically sorted. The response is not shared through the public market cache. Errors: 401 missing/invalid/expired session, 403 banned account.
      7. `PUT /api/auth/me/favorites/:ticker (JWT) → 204`
         - **Purpose**: Saves a supported ticker for the authenticated user without creating duplicates. Errors: 401/403 authorization, 404 unsupported symbol.
      8. `DELETE /api/auth/me/favorites/:ticker (JWT) → 204`
         - **Purpose**: Removes the authenticated user's saved ticker; removing an absent selection is harmless. Errors: 401/403 authorization.

2. **Market Service**
    - **Purpose**: Retrieves quotes and price history from Alpaca, keeps shared quotes (4-second lifetime) and daily history (60-second lifetime), serves the market endpoints, and provides a price lookup to other components. The normal server independently refreshes these caches and publishes full `market.snapshot` messages at `/api/market/events` (WS locally, WSS with HTTPS). The public stream contains market data only; user favorites and account data remain in authenticated APIs and MySQL. Connections receive an immediate snapshot; reconnects resynchronize missed state.
    - **Rationale**: One component talks to Alpaca, which limits external calls and keeps NFR-1 to NFR-3 testable in one place. The cache is a layer inside this component, not a component of its own.
    - **Interfaces**:
        1. `GET /api/market/stocks → StockList`
            - **Purpose**: Lists the 100 supported stocks (UC-05, UC-06). Returns the list even when individual stock data is stale or unavailable; each stock reports its own `status`. This endpoint does not return 503 solely because one or more quotes are unavailable.
            - `StockList { liveSymbols: string[], refreshIntervalMs: number, stocks: StockDetails[] }`. Quote prices and dollar changes are decimal **strings** or null; chart point prices and percentage changes are numbers. StockDetails also includes `currency`, `isFavorite`, `fetchedAt`, `performancePoints`, `retryAt`, and `error`. Public market responses do not load a caller's saved Favorites; those come from the authenticated Favorites API.
        2. `GET /api/market/stocks/:ticker → StockDetails`
            - **Purpose**: Returns one stock's latest quote and its data status (UC-07). Errors: 404 unsupported ticker, 503 no quote available. Stale quotes are returned with HTTP 200 and `status: 'stale'`.
            - `StockDetails { ticker, companyName, currentPrice, change, percentageChange, quoteAsOf, source, feed, status: 'ok' | 'stale' | 'unavailable', quoteAgeSeconds, historySource, history: { symbol, status: 'ok' | 'stale' | 'unavailable', points: [{ timestamp, price }] } }`
        3. `GET /api/market/stocks/:ticker/history → PriceHistory`
            - **Purpose**: Returns price history for the chart (UC-07), with its own status. Errors: 404 unsupported ticker, 503 history retrieval failed and no history points are available. Previously retrieved history remains available during provider outages.
            - `PriceHistory { symbol: string, status: 'ok' | 'stale' | 'unavailable', points: [{ timestamp: string, price: number }] }`
        4. `marketService.getStock(ticker) → Promise<MarketStock>` (Trading Service → Market Service)
            - **Purpose**: Supplies a fresh current price for validating and executing orders and valuing portfolios. Throws when a fresh quote is unavailable; a quote with `status: 'stale'` or `status: 'unavailable'` is not accepted for trading or portfolio valuation.
        5. `QuoteProvider.fetchQuotes(tickers)` and `QuoteProvider.fetchHistories(tickers)` (batch), with `fetchQuote(ticker)` and `fetchHistory(ticker)` single-symbol fallbacks (Market Service → Alpaca Market Data API)
            - **Purpose**: Retrieve current quotes and historical prices from Alpaca.
        6. `WS /api/market/events → market.snapshot`
            - **Purpose**: Publishes market-data snapshots to connected clients. Clients receive an immediate snapshot upon connection or reconnection. No personal account or Favorites data is included.

3. **Trading Service**
   - **Purpose**: Executes virtual orders, runs the limit-order worker that fills pending orders, computes portfolio valuations and history, and sends push notifications when pending limit orders are filled.
   - **Rationale**: Orders and the portfolio read and write the same tables and must use one valuation rule. Computing the total value in this component, not on the phone, keeps the portfolio and the leaderboard consistent.
   - **Interfaces**:
      1. `POST /api/trades/execute/market (JWT, { ticker, side, quantity }) → TradeResult`
         - **Purpose**: Executes a market buy or sell at the server's current price (UC-09, UC-12). Execution uses the server quote. Market orders reject a non-null `limitPrice`; a client quote cannot determine the fill price. Errors: 400 invalid input, unsupported ticker, insufficient cash or shares; 503 price unavailable or exhausted transaction retries.
         - `TradeResult { success: true, orderId: string, status: 'FILLED' | 'PENDING', executedPrice: number | null, cashBalance: number, ownedQuantity: number, availableQuantity: number, message: string }`
      2. `POST /api/trades/execute/limit (JWT, { ticker, side, quantity, limitPrice }) → TradeResult`
         - **Purpose**: Places a limit order (UC-10, UC-12). It fills immediately if the limit allows, otherwise it becomes pending with cash reserved for buy orders or shares reserved for sell orders. Errors as above, plus 400 invalid limit price.
      3. `POST /api/trades/orders/:id/cancel (JWT) → CancelResult`
         - **Purpose**: Cancels a pending order and releases its reserved cash or shares, depending on the order side (UC-11). Errors: 400 malformed order ID, 404 not found or not the caller's, 409 order is no longer pending.
         - `CancelResult { success: true, message: string, orderId: string, status: 'CANCELLED', releasedCash: number }`
      4. `GET /api/trades/position/:ticker (JWT) → PositionDetails`
         - **Purpose**: Returns the user's available cash and shares of one stock.
         - `PositionDetails { cashBalance: number, ownedQuantity: number, averageCost: number, availableQuantity: number }`
      5. `GET /api/trades/orders/pending (JWT) → PendingOrders`
         - **Purpose**: Lists the user's pending orders.
         - `PendingOrders { orders: [{ id, ticker, side, type, status, quantity, limitPrice, reservedCash, createdAt }] }`, with uppercase side/type/status values and ISO timestamp strings.
      6. `GET /api/portfolio (JWT) → PortfolioSummary`
         - **Purpose**: Returns the data for the Portfolio page and transaction history (UC-13, UC-14). Error: 503.
         - `PortfolioSummary { cashBalance, startingBalance, reservedCash, totalValue, profitLoss, returnPercent, holdings: [{ ticker, quantity, averageCost, price, value, profitLoss, returnPercent }], allocation: [{ label, percent, value }], pendingOrders: [{ id, ticker, side, type, status, quantity, limitPrice, createdAt }], recentTrades: [{ id, ticker, type, quantity, pricePerShare, totalAmount, createdAt }] }`. Monetary amounts are numbers in this response; timestamps are ISO strings. Return percentages can be null when no valid denominator exists.
      7. `valuePortfolio(input, prices) → Valuation` (Portfolio and Social routes → shared `market/valuation.ts`)
         - **Purpose**: The single valuation rule (cash + holdings at current prices + reserved cash), shared by the portfolio and the leaderboard.
      8. `notifyUser(userId, title, body) → Promise<void>` (Trading Service → Firebase Cloud Messaging, through the shared notification helper)
         - **Purpose**: Sends a push notification to the Trader's registered devices when a pending limit order is filled.
4. **Social Service**
   - **Purpose**: Manages friend requests and friendships, builds the leaderboard, publishes real-time friendship updates, and sends push notifications when friend requests are received or accepted.
   - **Rationale**: Keeps relationship management independent of trading and market-data retrieval.
   - **Interfaces**:
      1. `GET /api/friends (JWT) → FriendList`
         - **Purpose**: Lists accepted friends.
         - `FriendList { friends: [{ friendshipId: string, user: PublicProfile }] }`, where `PublicProfile { id: string, username: string | null, displayName: string | null, avatarUrl: string | null }`.
      2. `GET /api/friends/requests (JWT) → FriendRequestList`
         - **Purpose**: Lists pending requests.
         - `FriendRequestList { incoming: FriendRequest[], outgoing: FriendRequest[] }`, where `FriendRequest { id, senderId, recipientId, pairKey, status: 'PENDING', createdAt, sender: PublicProfile, recipient: PublicProfile }`.
      3. `POST /api/friends/requests (JWT, { username }) → 201 { request: FriendRequest }`
         - **Purpose**: Sends a friend request (UC-15). Errors: 400 invalid or own username, 404 user not found, 409 request or friendship already exists.
      4. `POST /api/friends/requests/:id/accept (JWT) → 204`
         - **Purpose**: Accepts an incoming request (UC-16). Returns 404 when no pending request belonging to this recipient can be updated, including wrong caller, missing request, or already accepted request. Common authentication errors still apply.
      5. `DELETE /api/friends/requests/:id (JWT) → 204`
         - **Purpose**: Declines an incoming request (UC-17) when the receiver calls it, and cancels an outgoing request (UC-18) when the sender calls it. Returns 404 for a missing, unauthorized, or non-pending relationship.
      6. `DELETE /api/friends/:id (JWT) → 204`
         - **Purpose**: Removes a friendship for both users (UC-19). Error: 404.
      7. `GET /api/friends/leaderboard (JWT) → Leaderboard`
         - **Purpose**: Returns the non-banned caller and accepted friends (UC-20), sorted by total value by default. Equal totals (including unavailable totals) place the caller first, then other users in ascending ID order. Android reorders the received entries when the user selects Return %. There is no implemented server-side `sortBy` contract. An unavailable valuation is null and sorted after available totals rather than causing the whole leaderboard to return 503.
         - `Leaderboard { entries: [{ user: PublicProfile, isYou: boolean, cashBalance: string | null, totalPortfolioValue: string | null, returnPercent: number | null }] }`. Rank and display name are derived by the frontend; the server does not return `rank` or `sortedBy`.
      8. `WS /api/friends/events (JWT) → { type: 'friends.ready' | 'friends.changed' }`
         - **Purpose**: Notifies authenticated clients of friendship changes so they can refresh their friends and pending requests.
      9. `PUT /api/notif/device (JWT, { installationId: string }) → 204`
          - **Purpose**: Registers a device for push notifications. Errors: 400 invalid installation ID, 409 installation belongs to another user.
      10. `DELETE /api/notif/device (JWT, { installationId: string }) → 204`
          - **Purpose**: Unregisters the user's device from push notifications.
      11. `sendNotification(installationId, title, body, userId) → Promise<string>` (Social Service → Firebase Cloud Messaging)
          - **Purpose**: Delivers friend-request and acceptance notifications to registered devices.

### **4.2. The Database**

1. **MySQL** - Stores users, accounts (cash), positions, orders, trades, friend requests, friendships, stock favorites, and notification device registrations - Chosen because it supports transactions and row-level locking, which prevent partial trades and overdrawn accounts when several requests arrive at once.

### **4.3. External Modules**

1. **Google Authentication Service** - Allows safe linkage between TradeOff and Google accounts - Chosen so we can authenticate in our app without using Firebase authentication services (which are prohibited).
2. **Alpaca Market Data API** - Supplies stock prices and market information for stock searches, virtual trading, and portfolio valuation - Chosen because real market data will help the app reflect normal markets, its main purpose!
3. **Firebase Cloud Messaging** - Delivers friend-request, acceptance, and limit-order execution notifications - Chosen to support push notifications even when TradeOff is not open.

### **4.4. Frameworks and Libraries**

1. **Jetpack Compose** - Builds the user interface - Chosen as it's required by the course and supports screens that react to changes in application state.
2. **Express.js** - Implements backend API routes and request-handling - Chosen as it's straightforward in organizing the Node.js/TypeScript backend.
3. **Retrofit + OkHttp** - Handles HTTP and WebSocket communication between the frontend and backend - Chosen as it provides structured API definitions and customizable connection.
4. **Android Credential Manager** - Support for things relevant to Google sign-in - Chosen so we can authenticate in our app without using Firebase Authentication.
5. **Prisma** - Defines database models, manages migrations, and accesses MySQL from the backend - Chosen for typed database queries and transactions for consistent updates.
6. **Jest and Supertest** - Runs automated backend tests and verifies HTTP API behavior - Chosen for constant and consistent testing of endpoints and backend code w/ coverage.
7. **Compose Testing APIs** - Automates interactions with Android Compose screens - Chosen to support verification of user flows through TradeOff.
8. **Firebase Admin SDK** - Sends push notifications from the backend - Chosen to support server-triggered notifications.
9. **Firebase Messaging SDK** - Receives push notifications on Android devices - Chosen to support notifications while TradeOff is in the foreground or background.
10. **ws** - Implements backend WebSocket communication - Chosen to support real-time market data and friendship updates without repeated polling.

### **4.5. Dependencies Diagram**

Arrows point from the dependent component to the service it uses. Responses and
pushed events follow those established connections and are not reverse dependencies.
The market cache is internal to Market Service.

```mermaid
flowchart LR
  Frontend[Android Frontend] --> User[User Service]
  Frontend --> Social[Social Service]
  Frontend --> Trading[Trading and Portfolio Service]
  Frontend --> Market[Market Service]
  Frontend --> Google[Google Authentication]
  Frontend --> FCM[Firebase Cloud Messaging]
  User --> Google
  User --> DB[(MySQL)]
  Social --> User
  Social --> DB
  Social --> Market
  Social --> FCM
  Trading --> User
  Trading --> DB
  Trading --> Market
  Trading --> FCM
  Market --> Alpaca[Alpaca quotes and historical bars]
```


### **4.6. Use Case Sequence Diagrams (5 Most Major Use Cases)**

**Browse Stocks**
![4.6-browse-stocks-sequence](images/4.6-browse-stocks-sequence.png)

**Place Market Buy**
![4.6-place-market-buy-sequence](images/4.6-place-market-buy-sequence.png)

**View Portfolio**
![4.6-view-portfolio-sequence](images/4.6-view-portfolio-sequence.png)

**Send Friend Request**
![4.6-send-friend-requests-sequence](images/4.6-send-friend-requests-sequence.png)

**View Leaderboard**
![4.6-view-leaderboard-sequence](images/4.6-view-leaderboard-sequence.png)

### **4.7. Design of Non-Functional Requirements**

1. **Response-Time Consistency (NFR-1)**
    - **Implementation**: The Market Service caches stock quotes and price history for 4 and 60 seconds, respectively. Background refreshes keep cached data current, reducing the need for requests to wait for Alpaca.

2. **Concurrent-Load Efficiency (NFR-2)**
    - **Implementation**: The backend handles requests asynchronously and shares cached market data across all users. This reduces redundant external API calls and supports simultaneous requests.

3. **External-Service Reliability (NFR-3)**
    - **Implementation**: The Market Service retains previously retrieved data during provider outages, reports its freshness through status fields, and rejects stale quotes for trading and portfolio valuation. Provider retry delays regulate subsequent retrieval attempts, allowing automatic recovery without restarting the application or backend.
