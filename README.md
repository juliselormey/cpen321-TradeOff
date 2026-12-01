# TradeOff installation guide

TradeOff is an Android investment-practice app with Google sign-in, live market
data, virtual trading, portfolios, and a friends leaderboard.

This guide runs the full backend and Android emulator on your computer using
**HTTP for local development**. Complete the one-time setup before starting the
app. HTTPS deployment is described separately below.

## 1. Install prerequisites and clone the repository

Install:

- Git.
- Node.js **22.x**, with npm **10.x**.
- MySQL Community Server **8.4 LTS**, running on port **3306**. Record your
  administrator password and enable automatic service startup if desired.
  MySQL Workbench alone does not install or start the database server.
- Android Studio, Android SDK Platform **35**, Platform-Tools, and Android Emulator.
- A **Pixel 9 / API 36 (Android 16, Baklava)** emulator with a **Google Play** image.
  SDK Platform 35 is the compile target; API 36 is the emulator used for evaluation.
- JDK **17** for Gradle. The repository pins its Gradle daemon and compilation
  toolchain to Java 17; allow Gradle to download the configured toolchain if needed.

Commands below use Windows PowerShell. On macOS/Linux use `npm`/`npx`, `cp`,
`curl`, and `./gradlew` in place of their Windows equivalents.

```powershell
git clone https://github.com/juliselormey/cpen321-TradeOff.git
cd cpen321-TradeOff
```

Open the cloned **frontend/** folder in Android Studio and let Gradle sync.
Preserve the `sdk.dir` entry Android Studio creates in `frontend/local.properties`.
Create and start the emulator, then sign in to its Play Store with your Google account.

The remaining sections identify the working directory for each command. Do not
run SQL commands in PowerShell; run them in a MySQL client.

## 2. Prepare Google, Firebase, and Alpaca access

You may use the team's existing projects with permission from their owner. A new
clone does not grant access to backend credentials or register your signing key.

### Google sign-in

**Choose the debug signing key before obtaining the SHA-1 in step 2.** Android
uses its automatically generated debug key by default. The optional shared
`debug.keystore` is useful when the team has already registered its SHA-1 with
Google; using that file is not a general requirement for running locally.

If the team provides an authorized shared key:

- Obtain it privately from the team and place it at **frontend/app/debug.keystore**,
  beside **frontend/app/build.gradle.kts**. Do not place it in the repository root.
- The existing Gradle configuration automatically selects that file when present
  (store/key password `android`, alias `androiddebugkey`). No Gradle code changes
  are needed. Without it, Gradle uses the default Android debug key.
- In **frontend/local.properties**, leave `DEBUG_APPLICATION_ID_SUFFIX` omitted
  or empty (`DEBUG_APPLICATION_ID_SUFFIX=`) so the package remains
  `com.example.cpen321application`.
- Select **Sync Project with Gradle Files** in Android Studio, then run the
  `signingReport` command below. Check the debug variant's **Store** path and
  **SHA1**; with the shared key, Store should point to `frontend/app/debug.keystore`.
  Confirm that SHA-1 is registered in the Google project you are using.
- Keep the keystore out of Git; `*.keystore` is already ignored. Share debug keys
  only through the team's approved channel; do not use a release signing key here.

If you use your own generated debug key, register its SHA-1 with Google instead.
Changing the key of an already installed debug app may require uninstalling that
app before reinstalling; uninstalling removes its local app data.

1. Use the team's Google Cloud project, or create your own. If creating your own,
   configure the Google Auth Platform branding and audience. Add tester accounts
   when the OAuth application is in testing mode.
2. From **frontend/**, obtain your debug signing SHA-1:

   ```powershell
   .\gradlew.bat signingReport
   ```

3. In that Google Cloud project, register an **Android OAuth client** for package
   `com.example.cpen321application` and the reported debug SHA-1. If using the
   team's project, ask its owner to register your signing certificate.
4. Create or obtain the **Web application OAuth client ID** from the same project.
   Use this exact ID for `GOOGLE_CLIENT_ID` in both backend and frontend settings.
   It is not the Android client ID or a Web client secret.
5. Leave `DEBUG_APPLICATION_ID_SUFFIX` unset unless you have separately registered
   the resulting package name for Google sign-in.

See [Google's sign-in setup](https://developer.android.com/identity/sign-in/credential-manager-siwg-implementation).

### Firebase notifications

Use the Firebase project associated with the same Google Cloud project. Register
its Android app with package `com.example.cpen321application`.

- Obtain the matching Android configuration file and place it at
  `frontend/app/google-services.json`. Keep the existing file when it already
  belongs to the authorized project you are using.
- Create `backend/creds/` if necessary, then obtain authorized Firebase
  service-account credentials and save them locally as
  `backend/creds/firebase-service-account.json`. Set the matching backend
  environment variable in section 4. Do not commit the private key.

### Alpaca market data

Create an Alpaca Paper Trading account or obtain authorized access to the team's
account. Generate a matching API key and secret with access to the stock data
used by the app. These credentials belong in the backend only.

## 3. Create the local MySQL database

Open MySQL Command Line Client, a MySQL Workbench SQL connection, or
`mysql -u root -p`. Connect with your administrator password, then run:

```sql
CREATE DATABASE tradeoff CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'tradeoff_app'@'localhost' IDENTIFIED BY 'YOUR_PASSWORD';
CREATE USER 'tradeoff_app'@'127.0.0.1' IDENTIFIED BY 'YOUR_PASSWORD';
GRANT ALL PRIVILEGES ON tradeoff.* TO 'tradeoff_app'@'localhost';
GRANT ALL PRIVILEGES ON tradeoff.* TO 'tradeoff_app'@'127.0.0.1';
```

Replace `YOUR_PASSWORD` with your chosen application-user password, not the root
password. These are one-time commands for a new database and users. Reuse an
existing setup with matching credentials rather than dropping its data.

Keep MySQL running throughout backend and app use. On Windows, check the MySQL
service in `services.msc` if it did not start automatically.

## 4. Configure the backend, then install dependencies

From the **repository root**:

```powershell
cd backend
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
New-Item -ItemType Directory -Force creds
```

**Edit and save backend/.env before running npm ci.** Installation runs
`prisma generate` through `postinstall`; Prisma's configuration needs
`DATABASE_URL` even though client generation does not connect to the database.
Merge these settings with any existing file:

```dotenv
PORT=3000
NODE_ENV=development
LOCAL_HTTP=true
DATABASE_URL="mysql://tradeoff_app:YOUR_PASSWORD@127.0.0.1:3306/tradeoff"
GOOGLE_CLIENT_ID=YOUR_WEB_CLIENT_ID.apps.googleusercontent.com
JWT_SECRET=YOUR_GENERATED_RANDOM_SECRET
ALPACA_API_KEY_ID=YOUR_ALPACA_KEY
ALPACA_API_SECRET_KEY=YOUR_MATCHING_ALPACA_SECRET
GOOGLE_APPLICATION_CREDENTIALS=./creds/firebase-service-account.json
E2E_ENABLED=false
```

- Use the application-user password from section 3 in `DATABASE_URL`. URL-encode
  reserved characters in its password component, such as `@`, `:`, `/`, or `#`.
- Use the matching Google Web client ID and external-service credentials from
  section 2. The Firebase credential path is relative to the backend directory.
- Generate a JWT secret with Node.js and paste the output into `.env`:

  ```powershell
  node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
  ```

Then, still in **backend/**:

```powershell
npm.cmd ci
npx.cmd prisma migrate deploy
```

`npm ci` installs the locked dependencies and generates the Prisma client.
`prisma migrate deploy` applies the committed migrations to the configured database.
No shadow database is required for this setup. A shadow database is needed only
when developing new migrations with `prisma migrate dev`.

For an existing database previously initialized with `prisma db push`, verify
schema equivalence before reconciling migration history. Do not reset it or mark
migrations as applied without verification.

`LOCAL_HTTP=true` skips certificate loading. OpenSSL and certificate generation
are not needed for this local setup. The server currently listens on all network
interfaces (`0.0.0.0`); keep development HTTP on a trusted local network and do
not use it for a public deployment. Never commit `.env`, service-account private
keys, or other real credentials.

## 5. Configure the frontend

Edit **frontend/local.properties**, preserving Android Studio's actual SDK path:

```properties
sdk.dir=C:/Users/YOUR_USERNAME/AppData/Local/Android/Sdk
API_BASE_URL=http://10.0.2.2:3000/
MARKET_API_BASE_URL=http://10.0.2.2:3000/
GOOGLE_CLIENT_ID=YOUR_WEB_CLIENT_ID.apps.googleusercontent.com
```

Use your own SDK location from Android Studio's SDK Manager. Use forward slashes
on Windows and do not quote property values. If copying `local.properties.example`,
replace its SDK path, both URL values, and Google client ID with the values above.

`10.0.2.2` lets the Android emulator reach your computer. Both URLs must point to
the same full local backend and match `PORT=3000`; retain the trailing slash.
If you change the backend port, change both URLs and the health checks as well.
A physical phone uses your computer's reachable LAN address instead of `10.0.2.2`.

## 6. Start and verify the app

In a terminal opened in **backend/**:

```powershell
npm.cmd run dev
```

Keep this terminal open. Startup should print `Server listening`. It starts the
API, limit-order worker, market refresh, and WebSocket updates together.

In a second terminal:

```powershell
curl.exe http://localhost:3000/health
curl.exe http://localhost:3000/api/market/stocks
```

The first request should return `{"status":"ok"}`. The second should return the
market catalog. Check its stock statuses and prices: a running server alone does
not prove that Alpaca credentials or live market data are working.

In Android Studio, open **frontend/**, select the configured Pixel 9 emulator,
and click **Run**. Sign in using an authorized Google account. A new account
starts with $10,000 in virtual cash.

Try these checks:

- Account: edit and save your display name and username. Usernames must be unique
  and use 3-24 letters, digits, or underscores; the server stores them lowercase.
- Market/Trading: inspect prices and charts, buy and sell a small quantity, and
  place or cancel a limit order. Invalid quantities and insufficient funds or
  shares should be rejected.
- Portfolio: check holdings, cash, pending orders, and transaction history.
- Social: connect a second authorized account to the same backend, send and
  accept a friend request, and inspect the leaderboard.

For later sessions, start MySQL, run `npm.cmd run dev` from **backend/**, and
launch the app. Do not recreate the database or reinstall dependencies each time.
Stop the backend with Ctrl+C. Restart it after changing `.env`. Rebuild/reinstall
the app after changing `local.properties`; sign out and back in when changing
backends.

## Optional: HTTPS deployment

Keep `LOCAL_HTTP` unset or `false` on an HTTPS deployment. Configure a private key
and certificate using `SSL_KEY_PATH` and `SSL_CERT_PATH`, or the defaults
`backend/certs/key.pem` and `backend/certs/cert.pem`. Set both frontend URLs to
the deployed HTTPS endpoint and rebuild the app. Its hostname must match the
certificate, and Android must trust the certificate chain.

A self-signed certificate is useful for backend-only HTTPS probes, but the app
will not automatically trust it. For example, with OpenSSL installed, run these
commands from **backend/** to test local backend HTTPS separately:

```powershell
New-Item -ItemType Directory -Force certs
openssl req -x509 -newkey rsa:2048 -sha256 -nodes -keyout certs/key.pem -out certs/cert.pem -days 365 -subj "/CN=localhost" -addext "subjectAltName=DNS:localhost,IP:127.0.0.1,IP:10.0.2.2" -addext "basicConstraints=critical,CA:TRUE"
```

After setting `LOCAL_HTTP=false` and restarting the backend:

```powershell
curl.exe --cacert certs/cert.pem https://localhost:3000/health
```

On Windows, Git commonly includes OpenSSL at
`C:/Program Files/Git/usr/bin/openssl.exe`; if needed, invoke the existing file
with PowerShell's call operator `&`. Never copy `key.pem` into the frontend.
The ordinary app setup in sections 4-6 uses HTTP and does not require these steps.

## Automated checks and course scripts

From **frontend/**:

```powershell
.\gradlew.bat testDebugUnitTest assembleDebug
```

From **backend/**:

```powershell
npm.cmd run build
npm.cmd run typecheck
npm.cmd test -- --runInBand --testPathPatterns=tests/mock
```

For automated Market, Trading, Portfolio, and Social acceptance tests, follow
[Local E2E Setup](documentation/Local_E2E_Setup.md) and
[Testing](documentation/Testing.md#commands-for-e2e-suites). That setup uses a
separate disposable database; do not use your ordinary application database for
resetting E2E tests. It also needs `.env` configured before `npm ci` for a fresh clone.

From the repository root, the feature runners are:

```powershell
.\scripts\run-market-e2e-tests.ps1
.\scripts\run-trading-e2e-tests.ps1
.\scripts\run-portfolio-e2e-tests.ps1
.\scripts\run-frontend-e2e-tests.ps1
```

The first three run their respective feature suites; the last runs all twelve
implemented use-case tests. Follow the linked guide's login and backend setup
requirements before using them.

This manual local setup does not use Docker. The supplied `run-backend.ps1` and
`run-backend.sh` deployment scripts currently invoke Docker Compose, whose
configuration still provisions MongoDB rather than the backend's MySQL database.
That deployment path needs separate correction and verification before it can be
used for course evaluation; do not treat it as equivalent to the local steps above.

## Troubleshooting

| Problem | Check |
| --- | --- |
| `npm ci` fails during `prisma generate` | Create and save `backend/.env` with a valid `DATABASE_URL` before installation. |
| Cannot connect to MySQL | Start the MySQL service; check the port, application-user credentials, database name, and URL-encoded password. |
| MySQL reports `ER_CANNOT_RETRIEVE_RSA_KEY` | Confirm `NODE_ENV=development` and a loopback database host for the local driver setting. Remote databases need an appropriate trusted TLS/public-key configuration. |
| Google sign-in fails | Check your debug SHA-1/package registration, tester access, Google Play emulator, and identical Web client IDs on both sides. |
| HTTP app cannot connect | Use `LOCAL_HTTP=true`, matching ports, and `http://10.0.2.2:3000/` for both emulator URLs; restart the backend and rebuild the app after changes. |
| HTTPS certificate or trust-anchor error | Use the local HTTP instructions for development, or an HTTPS endpoint with a hostname-matching certificate trusted by Android. |
| `MARKET_NOT_CONFIGURED` or unavailable prices | Check the matching Alpaca key/secret pair, market-data access, and backend working directory; restart after editing `.env`. |
| Notifications do not arrive | Check the matching Firebase Android config, backend service-account file, Google Play availability, and notification permission. |
| Account/Portfolio stops working after sign-in | Tokens expire after 15 minutes; sign out and sign back in. |
| Port 3000 is in use | Stop the older backend process before starting another. |
| PowerShell blocks `npm.ps1` | Use `npm.cmd` and `npx.cmd` as shown above. |
