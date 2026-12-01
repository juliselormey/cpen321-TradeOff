# Code Review

## 1. Change History

| **Change Date** | **Modified Sections** | **Rationale** |
|-----------------| --------------------- | ------------- |
| 2026-11-03      | Automated Code Review Results in response to Codacy information | Filling out the sections for submission to CP2 |
| 2026-11-18 | Section 3.1: Review performed | Record the submitted Excavator review, its scores, major rating-concurrency fault, and supporting PDF/screenshots. |
| 2026-11-18 | Section 2.4: Codacy type-warning investigation | Expand the investigation into per-pattern issues, locations, justifications, and follow-up actions while preserving earlier findings. |
| 2026-11-29 | Section 2 updating, Section 3 writeup (2.1, 2.2, 2.3, 2.4, 3.1, 3.2, 3.3) | Updating Codacy Results, peer review transaction and feedback usage before app release |
| 2026-11-30 | Section 2.4: certificate file-access justification | Record the deployment-only input boundary and primary sources while retaining configurable certificate paths and the visible Codacy finding. |
| 2026-11-30 | Sections 2.1-2.4: analysis evidence status | Remove the invalid commit marker, broken image references, and unrelated sample issue; describe the verified evidence still required for submission. |

---

## 2. Automated Code Review Results

### 2.1. Commit Hash Where Codacy Ran

**Pending verification from Codacy's analysis of the final submission commit on main.**
Record the full SHA shown by that analysis. The local HEAD or a passing GitHub
unit-test job does not establish which commit Codacy analyzed.

### 2.2. Unfixed Issues per Codacy Category

**Pending final Codacy Overview evidence.** Capture the category breakdown from
the same analysis as section 2.1, including its commit and date. Add the actual
screenshot files under `documentation/images/`, or transcribe the verified table
here. Current category counts have not been established by this document.

### 2.3. Unfixed Issues per Codacy Code Pattern

**Pending final Codacy Issues evidence.** Capture or transcribe the per-pattern
breakdown for that same commit. Save and link the actual images when available;
missing image references are not evidence, and no zero-issue result is assumed.

### 2.4. Justifications for Unfixed Issues

The retained certificate-file-access finding is assessed below. The
[TypeScript/Prisma investigation](Testing.md#51-typescript-any-and-prisma-decimal-warnings)
records a possible type-information discrepancy, not a blanket justification for
all `any` warnings. For every finding left in the final Codacy report, record its
pattern, actual source location, evidence, and source-based justification tied to
the analyzed commit. That per-issue inventory is still pending final analysis.
Keep the prescribed analysis configuration and checks unchanged.

#### Certificate file access: retained finding with source-based justification

- **Pattern:** `security/detect-non-literal-fs-filename`.
- **Location:** [`backend/src/index.ts`, `getCertBuffer`](../backend/src/index.ts),
  called only by HTTPS server startup for `env.sslKeyPath` and `env.sslCertPath`.
- **Input boundary:** These paths come from deployment environment variables
  `SSL_KEY_PATH`/`SSL_CERT_PATH` or the default certificate paths in
  [`backend/src/config/env.ts`](../backend/src/config/env.ts). They do not come
  from HTTP requests, app users, route parameters, or uploaded filenames.
  The buffers go directly to the HTTPS server's TLS key/certificate options.
- **Reason retained:** Operators need configurable certificate locations for
  deployment. Hardcoding paths would remove that supported configuration.
  This startup-only read is not an arbitrary-file-download endpoint. The
  assessment assumes deployment configuration and the certificate directory
  are writable only by trusted operators. Control of the environment or local
  filesystem invalidates that assumption. `path.resolve` is normalization,
  not validation or a traversal protection mechanism.
- **Primary sources:** The [ESLint security plugin maintainers](https://github.com/eslint-community/eslint-plugin-security#readme)
  state that its potential security hotspots require human triage and can include
  false positives. The [rule documentation](https://github.com/eslint-community/eslint-plugin-security/blob/main/docs/rules/detect-non-literal-fs-filename.md)
  identifies variable filenames as its trigger. [Node.js TLS documentation](https://nodejs.org/api/tls.html#tlscreatesecurecontextoptions)
  documents PEM key and certificate buffers as server configuration.
- **Status:** The finding remains enabled and visible. This is a justification
  for course-staff review, not a claim that Codacy cleared it. No suppression,
  file exclusion, or change to the prescribed lint configuration was added.

---

## 3. Manual Code Review Results

### 3.1. Review You Performed

- **Peer group reviewed:** [Excavator](https://github.com/ubc-cpen-321-excavator/excavator)
- **Reviewing group:** TradeOff
- **Reviewed branch and commit:** `a5517413ec51e5eafc0b7b469840a4a5b143b3a7 (main)`
- **Report date:** November 17th 2026
- **Date the artifacts were exchanged:** November 12th 2026
- **Review report:** [CP3_Excavator_Review.pdf](res/CP3_Excavator_Review.pdf)

| Section | Item | Score |
| --- | --- | --- |
| Manual code review | Code is maintainable, efficient, and handles error cases well | 7/10 |
| Manual test review | Tests cover one end-to-end feature and all interfaces of one component, including errors, edge cases, and correct assertions | 9/10 |
| Manual test review | Test code is maintainable and well-structured | 10/10 |
| Manual test review | Test implementation matches requirements and design | 8/10 |
| Manual test review | Non-functional requirements are tested well | 8/10 |
| Manual test review | Coverage is high and cases below 100% are well-justified | 9/10 |
| Manual test review | All backend tests can run automatically | 10/10 |
| Automated code review | Codacy runs with the required setup | 10/10 |
| Automated code review | Remaining Codacy issues are well-justified | 10/10 |

**Findings include**

- In `GemRepositoryImpl.kt`, the argument around line 49 does not affect the
  resulting API request.
- The add-gem method in the same file, starting around line 85, loses the HTTP
  status and error body, and its TODO does not address other exception types.
- The reviewer found no callers for the method starting around line 131 in
  `GemViewModel.kt`.
- `MainActivity.kt` contains substantial commented-out code.
- The roughly 900-line gem service mixes Place/Gem representation, Google API
  details, and application rules. The report recommends separating these
  responsibilities in accordance with the Single Responsibility Principle and
  separation of concerns.
- Test folders are well organized, and individual test names are descriptive.
- Some steps in Excavator's `Testing.md` do not match its implemented features;
  the report identifies a leftover “buy milk” to-do example.
- Expired-login tests check rejection by the server but do not verify the
  required navigation back to the sign-in screen.
- Non-functional tests measure server response speed but do not verify when
  updates appear on the screen.
- The report describes coverage as high while noting that a few things failed;
  it does not provide detailed coverage percentages or identify those failures.
- Backend tests run automatically once configured.
- Both automated-review items receive 10/10 in the PDF; it provides no further
  item-specific explanation for those scores.

**Major fault reported**

**Description:** ***concurrent rating submissions overwrite the correct GemScore***. Saving the rating, recounting the ratings, and applying the score are separate operations around lines 65-68 of the rating service. The gem service saves the score around lines 898-900 without a version check preventing an older calculation from replacing a newer one. The API reports success while storing an incorrect gem summary, potentially showing users misleading scores for a central application feature.

**Reproduction:** A reviewer-authored regression test
sends authenticated requests through the backend API using a real temporary
MongoDB database and controls the timing of the updates:

1. User A submits a five-star rating. The backend saves it and calculates count
   1 and average 5.
2. Pause A immediately before its calculated totals are applied to the gem.
3. User B submits a one-star rating. The backend calculates count 2 and average
   3, then saves the corresponding GemScore.
4. Resume A, allowing its earlier calculation to overwrite B's correct result.
5. Read the database after both requests finish. Both return HTTP 200, but the
   stored summary is inconsistent with the two individual ratings.

| Value | Expected | Actual |
| --- | --- | --- |
| Individual ratings | 5 and 1 | 5 and 1 |
| Gem rating count | 2 | 1 |
| Gem average rating | 3 | 5 |
| GemScore | 66 | 68.4 |

**Screenshots:**

![1st evidence from page 4 of the submitted review](images/excavator-review-evidence-1.png)

![2nd evidence from page 4 of the submitted review](images/excavator-review-evidence-2.png)

![3rd evidence from page 4 of the submitted review](images/excavator-review-evidence-3.png)

**Severity: High.** Two users can successfully rate the same gem concurrently,
but its stored rating count, average, and GemScore can become incorrect. This
violates the requirement that users' ratings be incorporated into the score
and that the score be recomputed after submission.

### 3.2. Review You Received

- **Reviewing group:** Excavator
- **Commit SHA that was reviewed:** `7ee336bea9c67146034e78bde72eb18ff6143139 (main)`
- **Review report received:** [draft_Code_Review_TradeOff.pdf](res/draft_Code_Review_TradeOff.pdf)

| **Section**          | **Item**                                                                                                                                             | **Score** |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| Manual code review   | Code is maintainable, efficient, handles error cases well                                                                                               | 6/10      |
| Manual test review   | Tests are complete, errors and edge cases are thoroughly tested, correct assertions are used                                                            | 6/10      |
| Manual test review   | Test code is maintainable and well-structured                                                                                                          | 7/10      |
| Manual test review   | Test implementation matches the requirements and design                                                                                                | 5/10      |
| Manual test review   | Non-functional requirements are tested well                                                                                                            | 1/10      |
| Manual test review   | Tests achieve high coverage and cases of < 100% coverage are well-justified                                                                            | 3/10      |
| Manual test review   | All back-end tests can be run automatically                                                                                                            | 2/10      |
| Automated code review| Codacy runs with the required setup                                                                                                                    | 7/10      |
| Automated code review| All remaining Codacy issues are well-justified                                                                                                          | 2/10      |

**Major fault reported against your project**

- **Description:** ***pending limit orders never execute.*** A normal ("market") order buys or sells right now at the current price. A limit order says "buy only if the price drops to $X" (or "sell only if it rises to $X"). If the price isn't there yet, the order waits as Pending, and for a buy the app sets the cash aside so it can't be spent twice. *A waiting limit order never goes through*. The price can pass the user's limit and the order stays Pending forever. The cash set aside for it stays locked until the user remembers to cancel the order by hand.

- **Severity: High**. Limit orders are a core part of TradeOff's own main use case 2 (Buy Stocks), which promises that a pending order "can be completed or cancelled later". In practice it can only be cancelled. Selling with a limit is broken the same way.

### 3.3. Actions Taken in Response to the Review

| **Finding** | **Action Taken** | **Commit / Location in Git** |
| --- | --- | --- |
| Pending limit orders never execute. | Started the limit-order worker during server startup, added shutdown handling and worker tests. | [`index.ts`](../backend/src/index.ts), [`limitWorker.ts`](../backend/src/trading/limitWorker.ts), [`limitWorker.test.ts`](../backend/tests/no-mock/limitWorker.test.ts) |
| Inconsistent Portfolio and Leaderboard valuations for reserved cash. | Centralized server-side valuation, accounting for available cash, reserved cash and holdings. | [`valuation.ts`](../backend/src/market/valuation.ts), [`portfolio.ts`](../backend/src/routes/portfolio.ts), [`friends.ts`](../backend/src/routes/friends.ts) |
| Developer shortcuts bypass Google authentication. | Removed authentication bypasses and added token verification tests. | [`service.ts`](../backend/src/auth/service.ts), [`googleVerify.test.ts`](../backend/tests/mock/googleVerify.test.ts) |
| Trading route type errors prevent compilation and test execution. | Separated order input validation and trading logic into dedicated modules. | [`orderInput.ts`](../backend/src/trading/orderInput.ts), [`service.ts`](../backend/src/trading/service.ts), [`trades.ts`](../backend/src/routes/trades.ts) |
| Starting balance is hard-coded repeatedly. | Centralized the starting balance in named backend and frontend constants. | [`trading.ts`](../backend/src/config/trading.ts), [`TradingDefaults.kt`](../frontend/app/src/main/java/com/example/cpen321application/TradingDefaults.kt) |
| Duplicated authentication and network error handling. | Consolidated authentication middleware and reusable network error handling. | [`4dc1742`](https://github.com/juliselormey/cpen321-TradeOff/commit/4dc1742), [`4caf31b`](https://github.com/juliselormey/cpen321-TradeOff/commit/4caf31b) |
| MainActivity, TradeScreen and PortfolioScreen are excessively long. | Split files into smaller composables, state holders and supporting modules. | [`4caf31b`](https://github.com/juliselormey/cpen321-TradeOff/commit/4caf31b) |
| Raw JSON errors are displayed to users. | Introduced readable error messages and removed debugging UI. | [`b20f787`](https://github.com/juliselormey/cpen321-TradeOff/commit/b20f787) |
| Sell validation ignores reserved shares; market orders send unnecessary prices. | Used available shares for validation and restricted limit prices to limit orders. | [`TradeState.kt`](../frontend/app/src/main/java/com/example/cpen321application/ui/trade/TradeState.kt) |
| Missing market prices are silently replaced with purchase prices. | Removed frontend valuation fallbacks, rejected stale prices and indicated unavailable valuations. | [`33f3db4`](https://github.com/juliselormey/cpen321-TradeOff/commit/33f3db4), [`valuation.ts`](../backend/src/market/valuation.ts) |
| ESLint safety checks are suppressed. | Removed suppression directives, refactored affected code and restored the course ESLint configuration. | [`service.ts`](../backend/src/auth/service.ts), [`e49ed4c`](https://github.com/juliselormey/cpen321-TradeOff/commit/e49ed4c) |
| Inconsistent profile API paths. | Consolidated profile operations under the authentication API. | [`4bc3e25`](https://github.com/juliselormey/cpen321-TradeOff/commit/4bc3e25), [`app.ts`](../backend/src/app.ts) |
| Insufficient backend API and edge-case testing. | Expanded mocked, non-mocked and unit tests across backend features and failure scenarios. | [`backend/tests/`](../backend/tests/), [`87760fd`](https://github.com/juliselormey/cpen321-TradeOff/commit/87760fd), [`5a40ed5`](https://github.com/juliselormey/cpen321-TradeOff/commit/5a40ed5) |
| Duplicated test setup and missing unit tests. | Added shared fixtures, mocks, setup helpers and unit tests. | [`helpers/`](../backend/tests/helpers/), [`unit/`](../backend/tests/unit/) |
| E2E tests cover only Market using a stand-in backend. | Expanded E2E tests to Market, Trading and Portfolio using the application backend. | [`a4d69aa`](https://github.com/juliselormey/cpen321-TradeOff/commit/a4d69aa), [`77d555d`](https://github.com/juliselormey/cpen321-TradeOff/commit/77d555d) |
| Missing NFR tests. | Added automated response-time, concurrent-load and provider-recovery tests. | [`33f3db4`](https://github.com/juliselormey/cpen321-TradeOff/commit/33f3db4), [`7a23fe2`](https://github.com/juliselormey/cpen321-TradeOff/commit/7a23fe2), [`nfr/`](../backend/tests/nfr/) |
| Low test coverage and inclusion of generated code. | Expanded coverage, excluded generated Prisma code and added combined coverage commands. | [`jest.config.js`](../backend/jest.config.js), [`package.json`](../backend/package.json), [`b3b6645`](https://github.com/juliselormey/cpen321-TradeOff/commit/b3b6645) |
| Missing automated backend testing through CI. | Added GitHub Actions for database preparation, Prisma generation and backend testing. | [`7e2fe4c`](https://github.com/juliselormey/cpen321-TradeOff/commit/7e2fe4c), [`91bcd96`](https://github.com/juliselormey/cpen321-TradeOff/commit/91bcd96), [`backend.yml`](../.github/workflows/backend.yml) |
| Missing test database configuration and setup instructions. | Added test environment templates, isolated database instructions and shared environment initialization. | [`.env.test.example`](../backend/.env.test.example), [`setupEnv.ts`](../backend/tests/setupEnv.ts), [`Testing.md`](Testing.md) |
