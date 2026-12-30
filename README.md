# Authentication API

![Version](https://img.shields.io/badge/version-1.0.0-blue)
![Node.js](https://img.shields.io/badge/Node.js-24.x%20(ESM)-green)
![Express](https://img.shields.io/badge/Express-5.3.0-black)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose%209.13.7-47A248)
![License](https://img.shields.io/badge/license-ISC-lightgrey)

A Node.js & Express 5 authentication backend featuring **JWT access/refresh tokens**, **MongoDB-backed session tracking with refresh token rotation**, **single-device and all-device logout**, and **6-digit email OTP verification** delivered via Gmail OAuth2 (`nodemailer`).

---

## Table of Contents

- [Features](#features)
- [Version & Tech Stack](#version--tech-stack)
- [Project Structure](#project-structure)
- [Architecture](#architecture)
- [Core Concepts & Definitions](#core-concepts--definitions)
- [Prerequisites](#prerequisites)
- [Installation & Linking Process](#installation--linking-process)
  - [1. Clone & Install Dependencies](#1-clone--install-dependencies)
  - [2. Link MongoDB Atlas](#2-link-mongodb-atlas)
  - [3. Generate a JWT Secret](#3-generate-a-jwt-secret)
  - [4. Link Gmail OAuth2 (Nodemailer)](#4-link-gmail-oauth2-nodemailer)
  - [5. Configure `.env`](#5-configure-env)
- [Running the Server](#running-the-server)
- [API Reference](#api-reference)
- [Database Schemas](#database-schemas)
- [DNS Fallback Behavior (Windows / Node.js)](#dns-fallback-behavior-windows--nodejs)
- [Security & Implementation Notes](#security--implementation-notes)
- [Troubleshooting](#troubleshooting)
- [License](#license)

---

## Features

- User registration with duplicate username/email protection
- 6-digit OTP generation, hashed storage (`SHA-256`), and HTML email delivery via Gmail OAuth2
- Email verification (`verified` flag updated on user, OTP records purged after success)
- Login blocked until email is verified
- Short-lived JWT **Access Token** (`15m`) returned in JSON response body
- Long-lived JWT **Refresh Token** stored in an `HttpOnly`, `Secure`, `SameSite=Strict` cookie and hashed in MongoDB (`session` collection)
- Refresh token **rotation** (issuing a new refresh token and overwriting the stored hash on every refresh)
- Authenticated profile lookup (`GET /api/auth/get-me`)
- Session revocation for **current device** (`logout`) and **all devices** (`logout-all`)
- Graceful MongoDB startup handling with automatic DNS fallback if `querySrv ECONNREFUSED` occurs on `mongodb+srv://` URLs
- Request logging via `morgan` and cookie parsing via `cookie-parser`

---

## Version & Tech Stack

**Project Version:** `1.0.0` (ES Modules: `"type": "module"`)  
**Runtime Tested:** Node.js `v24.18.0`  
**Entry Point:** `server.js`

| Package | Version | Purpose |
| --- | --- | --- |
| `express` | `^5.3.0` | HTTP server & routing framework |
| `mongoose` | `^9.13.7` | MongoDB ODM (schemas, models, queries) |
| `jsonwebtoken` | `^9.0.3` | Signing and verifying JWT access/refresh tokens |
| `nodemailer` | `^11.4.1` | Sending HTML OTP emails via Gmail OAuth2 |
| `cookie-parser` | `^1.4.7` | Parsing `Cookie` headers into `req.cookies` |
| `dotenv` | `^18.0.10` | Loading environment variables from `.env` |
| `morgan` | `^1.12.1` | HTTP request logging (`dev` format) |
| `nodemon` | `^3.1.15` | Auto-restarting development server |
| `node:crypto` | Built-in | SHA-256 hashing for passwords, OTPs, and refresh tokens |
| `node:dns` | Built-in | SRV DNS fallback for MongoDB Atlas connectivity |

> **Note:** `package.json` currently includes `"crypto": "^1.0.1"` (a deprecated npm placeholder). The application uses Node's built-in `node:crypto` module.

---

## Project Structure

```text
Authentication/
├── server.js                          # Entry point: connects to MongoDB & starts HTTP server
├── package.json                       # Project metadata, version, scripts & dependencies
├── .gitignore                         # Ignores node_modules/, .env, logs & editor files
├── .env                               # Local environment secrets (not committed)
└── src/
    ├── app.js                         # Express app setup, middleware & route mounting
    ├── config/
    │   ├── config.js                  # Validates & exports environment variables
    │   └── database.js                # Mongoose connection with querySrv DNS fallback
    ├── controller/
    │   └── auth.controller.js         # Route handlers (register, login, OTP, sessions)
    ├── models/
    │   ├── user.model.js              # User schema (`users` collection)
    │   ├── session.model.js           # Session schema (`session` collection)
    │   └── otp.model.js               # OTP schema (`otp` collection)
    ├── routes/
    │   └── auth.route.js              # `/api/auth/*` Express router
    ├── services/
    │   └── email.services.js          # Nodemailer Gmail OAuth2 transporter & `sendEmail`
    └── utils/
        └── utils.js                   # `generateOtp()` and `getOtpHtml(otp)` template
```

---

## Architecture

### System Architecture

```mermaid
flowchart LR
    Client["Client (Browser / Postman)"]
    App["Express 5 App (src/app.js)"]
    MW["Middleware: express.json, morgan, cookie-parser"]
    Router["Auth Router (/api/auth)"]
    Ctrl["Auth Controller"]
    Mongo[("MongoDB Atlas")]
    Gmail["Gmail SMTP (OAuth2)"]

    Client -->|"HTTP Request + Bearer / Cookie"| App
    App --> MW --> Router --> Ctrl
    Ctrl -->|"Users / Sessions / OTPs"| Mongo
    Ctrl -->|"sendEmail (OTP HTML)"| Gmail
    Ctrl -->|"JSON Response + HttpOnly Cookie"| Client
```

### Authentication & Session Lifecycle

```mermaid
sequenceDiagram
    participant C as Client
    participant S as Auth API
    participant DB as MongoDB
    participant M as Gmail OAuth2

    C->>S: POST /api/auth/register
    S->>DB: Create user (verified: false) + store hashed OTP
    S->>M: Send 6-digit OTP email
    S-->>C: 201 User registered

    C->>S: GET /api/auth/verify-email (JSON body: email, otp)
    S->>DB: Match otpHash, set user.verified = true, delete OTPs
    S-->>C: 200 Email verified

    C->>S: POST /api/auth/login
    S->>DB: Verify password & verified flag, create session (refreshTokenHash)
    S-->>C: 200 accessToken (15m) + Set-Cookie refreshToken (HttpOnly)

    C->>S: GET /api/auth/get-me (Authorization: Bearer accessToken)
    S->>DB: Verify JWT & fetch user
    S-->>C: 200 User profile

    C->>S: GET /api/auth/refresh-token (Cookie: refreshToken)
    S->>DB: Verify JWT & active session, rotate refreshTokenHash
    S-->>C: 200 New accessToken + rotated refreshToken cookie

    C->>S: GET /api/auth/logout (or /logout-all)
    S->>DB: Set session.revoked = true
    S-->>C: 200 Clear refreshToken cookie
```

---

## Core Concepts & Definitions

- **Access Token (JWT):** A short-lived (`15m`) signed token containing `{ id, sessionId }`. Sent in the `Authorization: Bearer <token>` header to access protected routes like `/api/auth/get-me`. Keeping it short-lived limits impact if leaked.
- **Refresh Token (JWT):** A long-lived (`7d` on login, `15d` on register/refresh) signed token containing `{ id }`. Stored in an `HttpOnly`, `Secure`, `SameSite=Strict` cookie so client-side JavaScript cannot read it via `document.cookie`.
- **Session Tracking:** Every login/register creates a document in MongoDB storing `user`, `refreshTokenHash`, `ip`, `userAgent`, and `revoked`. Because only the **SHA-256 hash** of the refresh token is stored, a database leak does not expose usable raw tokens.
- **Refresh Token Rotation:** When `/api/auth/refresh-token` is called, the server verifies the current token against the active (`revoked: false`) session, issues both a new access token and a new refresh token, and overwrites `session.refreshTokenHash` so the previous refresh token is invalidated.
- **Revocation (Logout / Logout All):**
  - `logout` sets `revoked: true` on the **current session** matching the cookie's hashed refresh token.
  - `logout-all` sets `revoked: true` on **every active session** belonging to `decoded.id`.
- **OTP Verification:** Registration generates a random 6-digit code, saves its SHA-256 hash in the `otp` collection, and sends the plain code in a styled HTML email. Verifying matches the hash, marks `user.verified = true`, and deletes all OTP records for that user.
- **OAuth2 Email Delivery:** Instead of using a raw Gmail password, Nodemailer authenticates with Google using `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `GOOGLE_REFRESH_TOKEN`.

---

## Prerequisites

- **Node.js** `>= 20` (tested on `v24.18.0`) and **npm**
- A **MongoDB Atlas** cluster (or local MongoDB connection URI)
- A **Google Cloud** project with the Gmail API enabled and OAuth2 credentials (for OTP emails)
- An API client such as **Postman**, **Thunder Client**, or **Insomnia**

---

## Installation & Linking Process

### 1. Clone & Install Dependencies

```bash
git clone https://github.com/rayapu776-ui/Authentication.git
cd Authentication
npm install
```

### 2. Link MongoDB Atlas

1. Sign in to [MongoDB Atlas](https://www.mongodb.com/atlas) and create a cluster (Free M0 works).
2. Under **Database Access**, create a database user and save its username and password.
3. Under **Network Access**, allow your current IP address (or `0.0.0.0/0` for development testing).
4. Click **Connect → Drivers** and copy the connection string:
   ```text
   mongodb+srv://<username>:<password>@<cluster-url>/<database-name>
   ```

### 3. Generate a JWT Secret

Run this in your terminal to generate a cryptographically strong 64-character hex secret:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

### 4. Link Gmail OAuth2 (Nodemailer)

1. Open the [Google Cloud Console](https://console.cloud.google.com/) and create or select a project.
2. Go to **APIs & Services → Library**, search for **Gmail API**, and click **Enable**.
3. Configure **OAuth consent screen** (External → add your Gmail account as a Test user).
4. Go to **APIs & Services → Credentials → Create Credentials → OAuth client ID** (Web application).
   - Add `https://developers.google.com/oauthplayground` as an **Authorized redirect URI**.
   - Copy your **Client ID** and **Client Secret**.
5. Open [Google OAuth 2.0 Playground](https://developers.google.com/oauthplayground/):
   - Click the gear icon → check **Use your own OAuth credentials** → paste your Client ID and Client Secret.
   - Select scope `https://mail.google.com/` and click **Authorize APIs** with your Gmail account.
   - Click **Exchange authorization code for tokens** and copy the **Refresh token**.

### 5. Configure `.env`

Create a `.env` file in the project root (already ignored by `.gitignore`):

```env
PORT=3000
MONGO_URL=mongodb+srv://<username>:<password>@<cluster-url>/<database-name>
JWT_SECRET=<your-64-char-hex-secret>

GOOGLE_USER=your-email@gmail.com
GOOGLE_CLIENT_ID=<your-google-oauth-client-id>
GOOGLE_CLIENT_SECRET=<your-google-oauth-client-secret>
GOOGLE_REFRESH_TOKEN=<your-google-oauth-refresh-token>
```

> All variables except `PORT` (defaults to `3000`) are strictly validated at startup in [src/config/config.js](src/config/config.js). The server will refuse to start if any required variable is missing.

---

## Running the Server

| Command | Description |
| --- | --- |
| `npm run dev` | Start with `nodemon server.js` (auto-reload on file changes) |
| `npm start` | Start with `node server.js` |

Expected healthy startup output:

```text
◇ injected env (6) from .env
Email server is ready to send messages
Connected to Db
Server is running on port 3000
```

Base URL: `http://localhost:3000/api/auth`

---

## API Reference

All endpoints are mounted under `/api/auth`.

| Method | Endpoint | Auth Required | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | None | Create user, store hashed OTP, send verification email |
| `GET` | `/api/auth/verify-email` | None | Verify email using `{ email, otp }` JSON body |
| `POST` | `/api/auth/login` | None | Authenticate verified user, issue tokens & session |
| `GET` | `/api/auth/get-me` | `Bearer` access token | Fetch authenticated user's profile |
| `GET` | `/api/auth/refresh-token` | `refreshToken` cookie | Rotate refresh token & issue new access token |
| `GET` | `/api/auth/logout` | `refreshToken` cookie | Revoke current session & clear cookie |
| `GET` | `/api/auth/logout-all` | `refreshToken` cookie | Revoke all active sessions for the user & clear cookie |

### `POST /api/auth/register`

**Request Body:**
```json
{
  "username": "alice",
  "email": "alice@example.com",
  "password": "StrongPassword123"
}
```

**Responses:**
- `201 Created` — Sets `refreshToken` cookie and returns:
  ```json
  {
    "message": "User registered successfully",
    "user": {
      "username": "alice",
      "email": "alice@example.com",
      "verified": false
    }
  }
  ```
- `400 Bad Request` — Missing required fields or Mongoose validation error
- `409 Conflict` — Username or email already exists

### `GET /api/auth/verify-email`

> **Note:** Currently registered as `GET` in [src/routes/auth.route.js](src/routes/auth.route.js) while reading `req.body`. Use Postman or another client that supports JSON bodies on `GET`.

**Request Body:**
```json
{
  "email": "alice@example.com",
  "otp": "123456"
}
```

**Responses:**
- `200 OK`
  ```json
  {
    "message": "Email verified successfully",
    "user": {
      "username": "alice",
      "email": "alice@example.com",
      "verified": true
    }
  }
  ```
- `400 Bad Request` — Missing fields or invalid OTP
- `404 Not Found` — Associated user not found

### `POST /api/auth/login`

**Request Body:**
```json
{
  "email": "alice@example.com",
  "password": "StrongPassword123"
}
```

**Responses:**
- `200 OK` — Sets `refreshToken` cookie and returns:
  ```json
  {
    "message": "Logged in successfully",
    "user": {
      "username": "alice",
      "email": "alice@example.com"
    },
    "accessToken": "<jwt-access-token>"
  }
  ```
- `400 Bad Request` — Missing email or password
- `401 Unauthorized` — Invalid credentials or `"Email not verified"`

### `GET /api/auth/get-me`

**Headers:**
```http
Authorization: Bearer <accessToken>
```

**Responses:**
- `200 OK`
  ```json
  {
    "message": "User fetched successfully",
    "user": {
      "username": "alice",
      "email": "alice@example.com"
    }
  }
  ```
- `401 Unauthorized` — Token missing, invalid, or expired
- `404 Not Found` — User not found

### `GET /api/auth/refresh-token`

**Cookie:** `refreshToken=<jwt-refresh-token>`

**Responses:**
- `200 OK` — Rotates `refreshToken` cookie and returns:
  ```json
  {
    "message": "Access token refreshed successfully",
    "accessToken": "<new-jwt-access-token>"
  }
  ```
- `401 Unauthorized` — Missing, invalid, expired, or revoked refresh token

### `GET /api/auth/logout`

**Cookie:** `refreshToken=<jwt-refresh-token>`

**Responses:**
- `200 OK` — Revokes the current session, clears `refreshToken` cookie:
  ```json
  {
    "message": "Logged out successfully"
  }
  ```
- `400 Bad Request` — Refresh token missing or session invalid/already revoked

### `GET /api/auth/logout-all`

**Cookie:** `refreshToken=<jwt-refresh-token>`

**Responses:**
- `200 OK` — Revokes all active sessions for the user, clears `refreshToken` cookie:
  ```json
  {
    "message": "Logged out from all devices successfully"
  }
  ```
- `400 Bad Request` — Refresh token missing
- `401 Unauthorized` — Invalid or expired refresh token

---

## Database Schemas

### `users` (`src/models/user.model.js`)

| Field | Type | Constraints |
| --- | --- | --- |
| `username` | `String` | Required, Unique |
| `email` | `String` | Required, Unique |
| `password` | `String` | Required (SHA-256 hex digest) |
| `verified` | `Boolean` | Default: `false` |

### `session` (`src/models/session.model.js`)

| Field | Type | Constraints |
| --- | --- | --- |
| `user` | `ObjectId` | Ref: `users`, Required |
| `refreshTokenHash` | `String` | Required (SHA-256 hex digest) |
| `ip` | `String` | Required |
| `userAgent` | `String` | Required |
| `revoked` | `Boolean` | Default: `false` |
| `createdAt` / `updatedAt` | `Date` | Auto-managed (`timestamps: true`) |

### `otp` (`src/models/otp.model.js`)

| Field | Type | Constraints |
| --- | --- | --- |
| `email` | `String` | Required |
| `user` | `ObjectId` | Ref: `users`, Required |
| `otpHash` | `String` | Required (SHA-256 hex digest) |
| `createdAt` / `updatedAt` | `Date` | Auto-managed (`timestamps: true`) |

---

## DNS Fallback Behavior (Windows / Node.js)

On some Windows + Node.js setups, c-ares defaults to `['127.0.0.1']` as the DNS server, causing Mongoose's `mongodb+srv://` lookup to fail with:

```text
Error: querySrv ECONNREFUSED _mongodb._tcp.<cluster>.mongodb.net
```

[src/config/database.js](src/config/database.js) automatically detects this specific error (`syscall === "querySrv"` and `code === "ECONNREFUSED"`), falls back to public DNS (`8.8.8.8`, `1.1.1.1`), and retries the connection. If system DNS already works, it is left untouched.

---

## Security & Implementation Notes

Keep these points in mind before deploying to production:

- **Password hashing:** Passwords currently use unsalted `SHA-256` for simplicity. For production, switch to salted slow hashing (`bcrypt`, `argon2`, or `crypto.scrypt`).
- **OTP expiration:** The `otp` schema records `timestamps`, but no TTL index is configured yet to auto-expire unused OTPs.
- **HTTP method for `verify-email`:** Registered as `GET` with a JSON request body; changing to `POST` ensures compatibility with browsers and strict HTTP proxies.
- **Session on register:** `register` currently creates a `session` and sets a `refreshToken` cookie before the user verifies their email, even though `login` requires `verified: true`.
- **Cookie flags in local HTTP testing:** `secure: true` is enabled on `refreshToken` cookies. Some HTTP clients may not send `Secure` cookies over plain `http://` (non-HTTPS) unless configured for localhost.
- **Token TTL alignment:** Refresh tokens use `expiresIn: "7d"` on `login` and `"15d"` on `register`/`refresh-token`, while the cookie `maxAge` is `7` days.
- **Same-second token rotation:** Calling `refresh-token` within the same Unix second as token creation yields an identical JWT because `id`, `iat`, and `exp` match. Adding a unique `jti` (`crypto.randomUUID()`) prevents that.
- **Secrets management:** Never commit `.env` or share database passwords/OAuth tokens. Rotate credentials if they are ever exposed.

---

## Troubleshooting

| Error | Cause | Fix |
| --- | --- | --- |
| `querySrv ECONNREFUSED` | Local Node DNS cannot resolve SRV records | Handled automatically by `src/config/database.js`; verify internet access if it persists |
| `EADDRINUSE: address already in use :::3000` | Another process is already listening on port `3000` | Stop the existing `node`/`nodemon` process or change `PORT` in `.env` |
| `MONGO_URL / JWT_SECRET / GOOGLE_* is not defined` | Missing key in `.env` | Add all required variables listed in [Configure `.env`](#5-configure-env) |
| `Error connecting to email server` | Invalid/expired Gmail OAuth2 refresh token or wrong `GOOGLE_USER` | Regenerate the OAuth2 refresh token with scope `https://mail.google.com/` |
| `Email not verified` on login | Account has not completed OTP verification | Call `/api/auth/verify-email` with the emailed 6-digit OTP |
| `Refresh token not found` | Cookie not sent by client | Ensure cookies are enabled (and check `secure: true` when testing over `http://`) |

---

## License

This project is licensed under the **ISC** license.
