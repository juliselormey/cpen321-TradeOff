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
| 2026-11-30 | Section 5: Codacy issue investigations | Record the Prisma/type-information investigation and certificate file-access assessment with primary sources, without changing course analysis settings. |
| 2026-11-30 | Sections 2.1-2.4, 3.2, and 4: test setup and execution evidence | Correct configuration/install order, test database selection, live test paths, coverage commands, and frontend runners; mark unverified final evidence explicitly pending. |
| 2026-11-30 | Sections 2.1.2 and 2.3-2.5: backend interface evidence | Record mock, no-mock, and combined interface results and tested revision. |
| 2026-11-30 | Section 3.2: NFR execution evidence | Record 3 passing suites, 8 passing tests, and NFR timing measurements. |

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
| **GET /api/market/stocks** | [`market.test.ts`](../backend/tests/live/market.test.ts) | [`marketApi.test.ts`](../backend/tests/mock/marketApi.test.ts), [`marketBatch.test.ts`](../backend/tests/mock/marketBatch.test.ts) | Alpaca Market Data API |
| **GET /api/market/stocks/:symbol** | [`market.test.ts`](../backend/tests/live/market.test.ts) | [`marketApi.test.ts`](../backend/tests/mock/marketApi.test.ts), [`marketBatch.test.ts`](../backend/tests/mock/marketBatch.test.ts) | Alpaca Market Data API |
| **GET /api/market/stocks/:symbol/history** | [`market.test.ts`](../backend/tests/live/market.test.ts) | [`marketApi.test.ts`](../backend/tests/mock/marketApi.test.ts), [`marketBatch.test.ts`](../backend/tests/mock/marketBatch.test.ts) | Alpaca Market Data API |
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

**Recorded backend interface test revision:** `f7945b5b8040f7cd786f17e9b62d8b0f4a59f8c0`.

Mock, no-mock, and combined interface results are recorded in sections 2.3-2.5.

**Final submission verification remains incomplete.** These interface images do
not establish Android device E2E results. Live Market evidence is in section 2.6.
NFR evidence is recorded separately in section 3.2. Record the remaining actual
results and verify the submission revision if code changes.

#### 2.1.3. Explanation on How to Run the Tests

Use Node.js 22.x, npm 10.x, and the Android prerequisites from the
[root README](../README.md). The commands below use Windows PowerShell;
use `npm`/`npx` instead of `npm.cmd`/`npx.cmd` on macOS/Linux.

**Use a fresh terminal for backend tests.** The shell database URL below takes
precedence over `.env` and `.env.test`. Close that terminal after testing so a
later application session does not accidentally use the test database.

##### A. Install dependencies after selecting the test configuration

Clone the repository if needed, then work from `backend/`:

```powershell
git clone https://github.com/juliselormey/cpen321-TradeOff.git
cd cpen321-TradeOff/backend
if (-not (Test-Path .env.test)) { Copy-Item .env.test.example .env.test }
```

Edit `.env.test` before installation. For database-backed tests, use the isolated
user/database created in part B. For mock and NFR tests only, a syntactically
valid placeholder URL is sufficient; no database server or real credentials are
needed. Keep `.env.test` private and replace any real credential placeholders.

Set the same test database URL explicitly in this terminal before installation:

```powershell
$env:DATABASE_URL = 'mysql://tradeoff_test:CHOOSE_LOCAL_PASSWORD@127.0.0.1:3306/tradeoff_test'
npm.cmd ci
npm.cmd run typecheck
```

Replace the password and port with your local test settings. `npm ci` generates
the Prisma client through `postinstall`. Prisma's configuration reads
`DATABASE_URL`, so it must be available before this command. Client generation
and typechecking do not connect to MySQL.

Jest loads `backend/.env.test` through `tests/setupEnv.ts`; Prisma commands load
`.env` by default. The explicit shell URL above ensures **both use the selected
test database**, even if `.env` points to the ordinary application database.
Existing shell variables also override credentials in `.env.test`; use a fresh
terminal to avoid stale settings.

##### B. Prepare a disposable database for database-backed tests

Skip this part when running only mock/NFR tests. For no-mock or combined
suites, start MySQL/MariaDB and open an administrator SQL connection. For a new
local database/user, run this SQL in that client:

```sql
CREATE DATABASE tradeoff_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'tradeoff_test'@'localhost' IDENTIFIED BY 'CHOOSE_LOCAL_PASSWORD';
CREATE USER 'tradeoff_test'@'127.0.0.1' IDENTIFIED BY 'CHOOSE_LOCAL_PASSWORD';
GRANT ALL PRIVILEGES ON tradeoff_test.* TO 'tradeoff_test'@'localhost';
GRANT ALL PRIVILEGES ON tradeoff_test.* TO 'tradeoff_test'@'127.0.0.1';
```

Use your chosen password in SQL, `.env.test`, and the shell URL. URL-encode reserved
password characters in URLs. Reuse an existing disposable setup with matching
credentials instead of dropping its database. Tests reset/delete records; never
point them at a production or ordinary application database.

Back in the same test terminal, from `backend/`, verify that `DATABASE_URL` points
to `tradeoff_test`, then apply migrations:

```powershell
npx.cmd prisma migrate deploy
```

This command needs the database server running. The test runners do not create
or migrate the database for you. For an older database initialized with `db push`,
use a new empty disposable database or verify/baseline its migration history
before proceeding; do not reset non-test data.

##### C. Run backend suites from backend/

API tests instantiate the Express app internally with Supertest. A separately
running `npm run dev` server is not required for these suites.

| Suite | Command | Requirements | Coverage/report location |
| --- | --- | --- | --- |
| Mocked interfaces | `npm.cmd run test:api:mock -- --runInBand` | Installed dependencies; no running MySQL or live provider needed | `coverage/mock/` |
| Database-backed interfaces | `npm.cmd run test:api:nomock` | Migrated disposable MySQL database | `coverage/no-mock/` |
| Combined interfaces | `npm.cmd test -- --runInBand tests/mock tests/no-mock --coverageDirectory=coverage/interface` | Migrated disposable MySQL database | `coverage/interface/` |
| Live Market API | `npm.cmd run test:market:api:live -- --coverageDirectory=coverage/live-market` | Authorized Alpaca key/secret in `.env.test`; an available database configuration if the app initializes its client | `coverage/live-market/` |
| Non-functional requirements | `npm.cmd run test:nfr` | Installed dependencies; controlled provider, no running backend/MySQL/emulator/live API needed | `reports/nfr/results.json`, `NFR-1.json`, `NFR-2.json` |

Live Market tests are in `tests/live/market.test.ts`, **not** `tests/no-mock/`.
The no-mock and combined commands do not select them. Missing Alpaca credentials
cause the live suite to skip; a skip is not a passing live-provider verification.
Live requests consume API quota, so run that suite deliberately.

To generate one coverage report including live Market tests, after preparing the
disposable database and authorized Alpaca credentials:

```powershell
npm.cmd test -- --runInBand tests/mock tests/no-mock tests/live --coverageDirectory=coverage/all-including-live
```

Open the corresponding `coverage/<suite>/index.html` for the HTML report.
Record statements, branches, functions, and lines. Explain uncovered cases rather
than changing the prescribed analysis setup to conceal them.

From the repository root, the course interface runner is
`.\scripts\run-backend-interface-tests.ps1` (`.sh` on macOS/Linux). It runs the
mock, no-mock, and combined interface groups with coverage; it needs the same
prepared test environment and does not select the separate live suite. The NFR
runner is `.\scripts\run-backend-nfr-tests.ps1` (`.sh` on macOS/Linux); use
`npm.cmd run test:nfr` above when collecting the dedicated NFR configuration's
JSON execution report.

##### D. Collect final submission evidence

Run the required suites on the final `main` revision and record its full commit
SHA, execution date, commands, pass/fail/skip counts, and saved reports. Attach
the mock/no-mock/combined coverage screenshots below. Record backend, live-provider,
and Android E2E results separately.

### 2.2. GitHub Actions Configuration Location

[`.github/workflows/backend.yml`](../.github/workflows/backend.yml)

### 2.3. Jest Coverage Report Screenshots With Mocks

The results show **29 suites and 393 tests passed**, with no
failed or skipped tests reported. Command:
`npm.cmd run test:api:mock -- --runInBand`.

| Coverage metric | Result |
| --- | --- |
| Statements | 87.83% (1040/1184) |
| Branches | 82.86% (503/607) |
| Functions | 89.83% (212/236) |
| Lines | 87.99% (894/1016) |

![Mock interface test results and per-file coverage](images/mock-test-results.png)

![Additional terminal view of mock interface coverage](images/mock-test-coverage.png)

### 2.4. Jest Coverage Report Screenshots Without Mocks

The results show **17 suites and 289 tests passed**, with no
failed or skipped tests reported. The results match the database-backed interface
group (`tests/no-mock`); its documented command is `npm.cmd run test:api:nomock`.

| Coverage metric | Result |
| --- | --- |
| Statements | 72.29% (856/1184) |
| Branches | 64.90% (394/607) |
| Functions | 66.52% (157/236) |
| Lines | 76.67% (779/1016) |

![No-mock interface test results and per-file coverage](images/no-mock-test-results.png)

### 2.5. Combined Interface Coverage

The results show **46 suites and 682 tests passed**, with no
failed or skipped tests reported, and 100% across all four coverage metrics.
These totals match the mock and no-mock interface groups combined
(29 + 17 suites; 393 + 289 tests), as selected by the course interface runner's
final phase. That phase selects `tests/mock/` and `tests/no-mock/` and writes to
`backend/coverage/interface/`.

This evidence covers the mock and no-mock interface groups; the separate live
Market results are recorded in section 2.6.

| Coverage metric | Result |
| --- | --- |
| Statements | 100% (1184/1184) |
| Branches | 100% (607/607) |
| Functions | 100% (236/236) |
| Lines | 100% (1016/1016) |

![Combined interface test results and per-file coverage](images/combined-interface-test-results.png)

Coverage follows the file scope in `backend/jest.config.js`.

---

### 2.6. Live Market API Evidence

The results show **1 suite and 9 tests passed**, with no failures
or skips reported, for `tests/live/market.test.ts` (Jest time: 2.576 s).
The cases cover stock listing, supported/unsupported symbols, history, response
metadata, case-insensitive symbols, caching, and unsupported-symbol errors.

| Coverage metric | Result |
| --- | --- |
| Statements | 35.97% (426/1184) |
| Branches | 17.95% (109/607) |
| Functions | 27.11% (64/236) |
| Lines | 38.87% (395/1016) |

This coverage is for the live Market suite alone across the configured backend
coverage scope; it is separate from the combined interface report.

![Live Market API passing cases](images/live-market-test-cases.png)

![Live Market API test totals and coverage](images/live-market-test-results.png)

---

## 3. Tests of Non-Functional Requirements

### 3.1. Test Locations in Git

| **Non-Functional Requirement** | **Location in Git** |
| --- | --- |
| **Response-Time Consistency (NFR-1)** | [`backend/tests/nfr/responseTime.test.ts`](../backend/tests/nfr/responseTime.test.ts) |
| **Concurrent-Load Efficiency (NFR-2)** | [`backend/tests/nfr/concurrentLoad.test.ts`](../backend/tests/nfr/concurrentLoad.test.ts) |
| **External-Service Reliability (NFR-3)** | [`backend/tests/nfr/providerRecovery.test.ts`](../backend/tests/nfr/providerRecovery.test.ts) |

### 3.2. Test Verification and Logs

**NFR results:** all **3 suites and
8 tests passed**, with no failures or skips reported; total Jest time was
4.883 seconds. The suite covers NFR-1, NFR-2, and six NFR-3 cases.

![NFR response-time, concurrent-load, and provider-recovery test results](images/nfr-test-results.png)

Earlier measurements are dated 2026-11-19; current results are listed separately.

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

    **Additional NFR-1-only run:** the results show one suite and
    one test passed, with no failures or skips reported (Jest time: 1.658 s).
    This run selects NFR-1 only.

    Command from `backend/`:
    `npm.cmd test -- --config jest.nfr.config.js --runInBand --runTestsByPath tests/nfr/responseTime.test.ts`

    | **Endpoint** | **Requests** | **p95 (ms)** | **Failed Responses** |
    | --- | --- | --- | --- |
    | `/api/market/stocks` | 100 | 9.06 | 0 |
    | `/api/market/stocks/AAPL` | 100 | 2.09 | 0 |
    | `/api/market/stocks/AAPL/history` | 100 | 1.96 | 0 |

    Values are rounded to two decimals; all are below 1000 ms.

    ![NFR-1 detailed endpoint timings and passing result](images/nfr-1-test-results.png)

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

    **Results:** `concurrentLoad.test.ts` passes its one NFR-2 test.
    Endpoint measurements (rounded to two decimals):

    | **Endpoint** | **Requests** | **p95 (ms)** | **Failed Responses** |
    | --- | --- | --- | --- |
    | `/api/market/stocks` | 100 | 79.67 | 0 |
    | `/api/market/stocks/AAPL` | 100 | 75.25 | 0 |
    | `/api/market/stocks/AAPL/history` | 100 | 75.99 | 0 |

    All three p95 values are below 1000 ms. The displayed `1624 ms` is the
    complete test duration, not a p95 measurement.

- **External-Service Reliability (NFR-3)**

  - **Verification:** The test simulates Alpaca outages and verifies that previously retrieved market data is retained with `status: 'stale'`, while data that has never been retrieved is reported as `status: 'unavailable'`. It verifies that stale prices are rejected by trading and portfolio valuation, that provider retry delays are respected, and that fresh data is retrieved after recovery without restarting the application or backend.

    Jest's fake timers and a controlled provider allow the outage and recovery scenarios to be reproduced deterministically.

  - **Log Output**

    Following the production fix, all three NFR suites passed, with eight tests passed and no failures.

    Detailed execution evidence: `backend/reports/nfr/results.json`.

    **Results:** `providerRecovery.test.ts` passes all six NFR-3
    cases: retaining stale data during an outage, retry/recovery without restart,
    rejecting stale trading quotes, rejecting stale portfolio prices, rejecting
    cold-cache unavailable prices, and recovering cold-cache valuation. Together
    with NFR-1 and NFR-2, this gives the visible total of 8 passing tests in 3 suites.

---

## 4. Front-end Test Specification

### 4.1. Location in Git of Front-end Test Suite:

[`frontend/app/src/androidTest/java/com/example/cpen321application/e2e/`](../frontend/app/src/androidTest/java/com/example/cpen321application/e2e/)

### Commands for E2E suites

Build the debug APK from `frontend/` with `.\gradlew.bat assembleDebug`.
A successful build does not replace Android device E2E verification.

The Android debug build succeeded in 26 seconds, with 46 actionable tasks
(4 executed, 42 up-to-date).

![Successful Android debug build](images/android-debug-build.png)

For instrumented E2E, complete [Local E2E Setup](Local_E2E_Setup.md) first. It
uses a separate `tradeoff_e2e_<name>` database, a normal backend running with
`LOCAL_HTTP=true`/`E2E_ENABLED=true`, matching frontend HTTP URLs, real Google
sign-in, authorized Alpaca access, and a connected Pixel 9/API 36 Google Play
emulator. Sign in and return to Market before starting the runner. Do not run
resetting backend interface tests against the same database at the same time.

Keep the backend running in its own terminal. From the repository root:

```powershell
.\scripts\run-market-e2e-tests.ps1
.\scripts\run-trading-e2e-tests.ps1
.\scripts\run-portfolio-e2e-tests.ps1
.\scripts\run-frontend-e2e-tests.ps1
```

The first three are feature-specific alternatives. The final command runs all
12 use cases, including the two Social cases; there is no need to run all four
commands to get one complete run. Individual case commands and `.sh` equivalents
are listed in the linked local guide. These runners build/run instrumented tests.
They save timestamped reports under
`frontend/app/build/reports/e2e-<feature>/<timestamp>/`. Keep the final run's
reports and attach execution evidence for each required use case below.

### 4.2. Tests

**December 1 Android E2E results.** The full run on Pixel 9 (API 36) passed 19 of 20 tests, with zero skipped. Browse Stocks failed its final account check after the session expired. The separate Browse Stocks rerun after signing in passed 1 of 1 test. [Original Browse Stocks failure report](reports/android-e2e/2026-12-01/browse-stocks-initial/com.example.cpen321application.e2e.BrowseStocksE2ETest.html).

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

    **Execution evidence:** 1/1 tests passed, 0 skipped. Passed in a separate rerun after signing in again. [Gradle HTML report](reports/android-e2e/2026-12-01/browse-stocks/com.example.cpen321application.e2e.BrowseStocksE2ETest.html).

    ![Browse Stocks Android E2E result](reports/android-e2e/2026-12-01/browse-stocks/browse-stocks-e2e-result.png)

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

    **Execution evidence:** 1/1 tests passed, 0 skipped. [Gradle HTML report](reports/android-e2e/2026-12-01/search-stocks/com.example.cpen321application.e2e.SearchStocksE2ETest.html).

    ![Search Stocks Android E2E result](reports/android-e2e/2026-12-01/search-stocks/search-stocks-e2e-result.png)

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

    **Execution evidence:** 1/1 tests passed, 0 skipped. [Gradle HTML report](reports/android-e2e/2026-12-01/view-stock-details/com.example.cpen321application.e2e.ViewStockDetailsE2ETest.html).

    ![View Stock Details Android E2E result](reports/android-e2e/2026-12-01/view-stock-details/view-stock-details-e2e-result.png)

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

    **Execution evidence:** 1/1 tests passed, 0 skipped. [Gradle HTML report](reports/android-e2e/2026-12-01/manage-favorites/com.example.cpen321application.e2e.ManageFavoritesE2ETest.html).

    ![Manage Favorite Stocks Android E2E result](reports/android-e2e/2026-12-01/manage-favorites/manage-favorites-e2e-result.png)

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

    **Execution evidence:** 5/5 tests passed, 0 skipped. [Gradle HTML report](reports/android-e2e/2026-12-01/place-market-buy/com.example.cpen321application.e2e.TradingE2ETest.html).

    ![Place Market Buy Android E2E result](reports/android-e2e/2026-12-01/place-market-buy/place-market-buy-e2e-result.png)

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

    **Execution evidence:** 1/1 tests passed, 0 skipped. [Gradle HTML report](reports/android-e2e/2026-12-01/place-limit-order/com.example.cpen321application.e2e.PlaceLimitOrderE2ETest.html).

    ![Place Limit Order Android E2E result](reports/android-e2e/2026-12-01/place-limit-order/place-limit-order-e2e-result.png)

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

    **Execution evidence:** 1/1 tests passed, 0 skipped. [Gradle HTML report](reports/android-e2e/2026-12-01/cancel-pending-orders/com.example.cpen321application.e2e.CancelPendingOrderE2ETest.html).

    ![Cancel Pending Orders Android E2E result](reports/android-e2e/2026-12-01/cancel-pending-orders/cancel-pending-orders-e2e-result.png)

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

    **Execution evidence:** 1/1 tests passed, 0 skipped. [Gradle HTML report](reports/android-e2e/2026-12-01/sell-shares/com.example.cpen321application.e2e.SellSharesE2ETest.html).

    ![Sell Shares Android E2E result](reports/android-e2e/2026-12-01/sell-shares/sell-shares-e2e-result.png)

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

    **Execution evidence:** 5/5 tests passed, 0 skipped. [Gradle HTML report](reports/android-e2e/2026-12-01/view-portfolio/com.example.cpen321application.e2e.PortfolioE2ETest.html).

    ![View Portfolio Android E2E result](reports/android-e2e/2026-12-01/view-portfolio/view-portfolio-e2e-result.png)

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

    **Execution evidence:** 1/1 tests passed, 0 skipped. [Gradle HTML report](reports/android-e2e/2026-12-01/view-transaction-history/com.example.cpen321application.e2e.ViewTransactionHistoryE2ETest.html).

    ![View Transaction History Android E2E result](reports/android-e2e/2026-12-01/view-transaction-history/view-transaction-history-e2e-result.png)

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

    **Execution evidence:** 1/1 tests passed, 0 skipped. [Gradle HTML report](reports/android-e2e/2026-12-01/send-friend-request/com.example.cpen321application.e2e.SendFriendRequestE2ETest.html).

    ![Send Friend Request Android E2E result](reports/android-e2e/2026-12-01/send-friend-request/send-friend-request-e2e-result.png)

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

    **Execution evidence:** 1/1 tests passed, 0 skipped. [Gradle HTML report](reports/android-e2e/2026-12-01/view-leaderboard/com.example.cpen321application.e2e.LeaderboardE2ETest.html).

    ![View Leaderboard Android E2E result](reports/android-e2e/2026-12-01/view-leaderboard/view-leaderboard-e2e-result.png)


---

## 5. Codacy Issue Investigations

### 5.1. TypeScript `any` and Prisma Decimal warnings

Codacy reports type-safety warnings involving Prisma Decimal types and inferred
`any` values across the backend, including unsafe member access, unsafe returns,
and union types containing `any`.

The investigation confirmed the following project facts:

- The project uses Prisma 7's `prisma-client` generator with a custom generated
  output directory, configured in
  [`schema.prisma`](../backend/src/prisma/schema.prisma).
- `Prisma.Decimal` is imported directly from the generated Prisma Client.
- The project's TypeScript compiler recognizes `Prisma.Decimal` without
  reporting type errors in the checked project.
- [GitHub Actions](../.github/workflows/backend.yml) runs `npx prisma generate`
  before TypeScript typechecking.

The [typescript-eslint typed-linting documentation](https://typescript-eslint.io/troubleshooting/typed-linting/)
explains that type-aware rules rely on TypeScript's type information and the
selected TypeScript project. It also describes erroneous `no-unsafe-*` reports
on `any` or error-typed values when type information is stale. Differences in
project configuration or unavailable imported declarations therefore need
investigation before interpreting these findings as application defects.

These observations suggest a **potential discrepancy** between Codacy's
analysis environment and the normal TypeScript compilation environment. They
do not establish that every reported issue is a false positive.

**Resolution status:** Verify which TypeScript project Codacy analyzes and
whether its environment can resolve the generated Prisma Client and dependency
types. Application-level casts, duplicate type declarations, or generated-file
commits are not justified solely by unresolved analysis warnings. Genuine type
errors must still be fixed when reproduced. Keep the course-provided lint files,
Codacy settings, checks, and file scope unchanged; unresolved findings require
individual evidence and justification in
[`Code_Review.md`](Code_Review.md#24-justifications-for-unfixed-issues).

### 5.2. Non-literal certificate path passed to `fs.readFileSync`

In [`backend/src/index.ts`](../backend/src/index.ts), `getCertBuffer` passes the
variable `resolved` to `fs.readFileSync`. The security rule flags non-literal
filenames as potential file-access hotspots; it does not establish that an
attacker controls the filename in a particular application.

If an attacker controls a path, sequences such as `../` or an absolute pathname
may allow access outside the intended directory, including configuration files
or credentials. This is the path-traversal risk described by CWE-22 and OWASP.
`path.resolve()` normalizes the path; it is not an allowlist or a guarantee that
traversal is prevented.

**Assessment of this code:** The TLS certificate paths originate from deployment
configuration (`SSL_KEY_PATH` and `SSL_CERT_PATH`) or the default paths in
[`backend/src/config/env.ts`](../backend/src/config/env.ts), not HTTP request
input. They are read during server startup to configure HTTPS. This assessment
assumes that only trusted operators can modify the deployment environment and
certificate files. It does not apply if an attacker can control those inputs.

**Resolution status:** Configurable certificate paths are retained. The finding
remains visible and enabled, without suppression comments. The source-based
justification in `Code_Review.md` is subject to course-staff review; it is not a
claim that Codacy cleared the issue.

Sources:

- [MITRE CWE-22: Improper Limitation of a Pathname to a Restricted Directory](https://cwe.mitre.org/data/definitions/22.html).
- [OWASP: Path Traversal](https://community.owasp.org/attacks/Path_Traversal).
- [ESLint security plugin: detect-non-literal-fs-filename rule](https://github.com/eslint-community/eslint-plugin-security/blob/main/docs/rules/detect-non-literal-fs-filename.md).
- [ESLint security plugin maintainers' explanation of human triage and false positives](https://github.com/eslint-community/eslint-plugin-security#readme).
