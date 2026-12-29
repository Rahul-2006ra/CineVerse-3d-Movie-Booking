# CineVerse 3D

> **360° Immersive Cinema Seat Booking Platform** — Explore a curved IMAX auditorium in 3D, preview the exact screen sightline from any seat, watch official studio trailers projected onto the virtual cinema screen, and complete end-to-end bookings with INR pricing and cross-device QR ticket verification.

![CineVerse 3D](https://img.shields.io/badge/CineVerse-3D_Cinema_Booking-06b6d4?style=for-the-badge)
![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![Three.js](https://img.shields.io/badge/Three.js-R3F_9-000000?style=for-the-badge&logo=threedotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![Express](https://img.shields.io/badge/Express-4-111827?style=for-the-badge&logo=express&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase-Firestore_%26_Auth-FFCA28?style=for-the-badge&logo=firebase&logoColor=black)

**Live Demo:** [cineverse-3d-2.ai.studio](https://cineverse-3d-2.ai.studio/)

---

## Table of Contents

- [1. Project Introduction](#1-project-introduction)
- [2. Key Features](#2-key-features)
- [3. How CineVerse 3D Works](#3-how-cineverse-3d-works)
- [4. CineVerse 3D vs BookMyShow](#4-cineverse-3d-vs-bookmyshow)
- [5. Technical Architecture & Technology Stack](#5-technical-architecture--technology-stack)
- [6. Project Architecture](#6-project-architecture)
- [7. Screenshots & Demo](#7-screenshots--demo)
- [8. Installation & Local Setup](#8-installation--local-setup)
- [9. Project Structure](#9-project-structure)
- [10. Future Enhancements](#10-future-enhancements)
- [11. Closing](#11-closing)

---

## 1. Project Introduction

Conventional movie ticket booking relies on flat 2D grids of squares. Users rarely know how far a row actually feels from a curved screen, how steep the side viewing angle is, or how a recliner seat compares to a standard seat before they pay.

**CineVerse 3D** transforms online booking into an interactive, browser-based spatial cinema experience:

- **Problem solved:** Eliminates guesswork around screen distance, off-center viewing angles, acoustic sweet spots, and recliner comfort during seat selection.
- **Core innovation:** Combines an instanced 204-seat 3D auditorium, seat-level first-person POV with animated recline postures, perspective-mapped YouTube trailer projection on the virtual curved screen, and transactional full-stack booking with cross-device QR verification.

---

## 2. Key Features

### Immersive 3D Experience

| Feature | What It Does |
| :--- | :--- |
| **Interactive 3D Auditorium** | Real-time curved IMAX hall built with Three.js and React Three Fiber, featuring 204 instanced seats across 12 stadium-riser rows (`A–J` standard/executive, `K–L` recliners), aisles, lighting, and a concave screen. |
| **360° Camera Experience** | Unrestricted horizontal orbit, vertical tilt, scroll/pinch zoom, wall/floor collision clamping, and instant camera presets (`360° Overview`, `Front / Stage`, `Back Balcony`, `Left Flank`, `Right Flank`, `Zoom to Selected Seat`). |
| **Individual Seat Selection** | Click or hover any seat directly in 3D or on the synchronized 2D mini-map. Displays live availability, row/tier label, INR price, and a floating seat inspection HUD (up to 8 seats per booking). |
| **Seat-Level POV (`3. View`)** | Places the camera at the chosen seat's physical coordinates and eye height, showing live viewing distance (m), off-center angle (°), acoustic zone, and a sightline quality score. Supports three recline modes: **Upright (98°)**, **Lounge (115°)**, and **Full Recliner (135°)**. |
| **Watch Trailers on the Cinema Screen** | Projects official studio YouTube trailers directly onto the virtual curved screen using real-time 3D-to-2D homography (`CSS matrix3d`) with zero React re-renders per frame. Includes in-bar movie switching, play/pause, mute/unmute, a `Drag 3D / Player Active` toggle, procedural `Motion Scene` and `Movie Poster` modes, and an embed-restriction fallback card. |
| **2D Fallback Experience** | Automatically detects WebGL availability, runtime errors (`WebGLErrorBoundary`), and GPU context loss (`webglcontextlost`), falling back seamlessly to `Interactive 2D Seating Mode Active` where seat selection, categories, INR pricing, and checkout remain 100% usable. Devices using software WebGL automatically switch to on-demand rendering (`frameloop="demand"`) and lower DPR. |

### Smart Booking & Operations

- **AI Seat Concierge:** Natural-language assistant (`POST /api/ai/concierge`) powered by Gemini (`@google/genai`) when `GEMINI_API_KEY` is configured, backed by a deterministic smart matchmaker fallback that parses city, budget, group size, format, language, showtime, recliner preference, and snacks—then applies recommendations directly in 3D.
- **Multiple Seating Categories & Venue Tiers (INR):** 4 cities (`Bengaluru`, `Mumbai`, `Hyderabad`, `Delhi NCR`) × 3 auditorium tiers (**12 venues**):
  - **Local Multiplex:** Standard Front/Mid `₹250` · Standard Prime `₹300` · Recliner `₹500`
  - **Premium Recliner:** Standard `₹300` · Lounge Recliner `₹550` · Lounge Recliner+ `₹600`
  - **Luxury Mall Lounge:** Executive `₹800` · Gold Recliner `₹1,000`
- **Rolling 15-Day Movie Schedule:** Dynamically generated local calendar (`Today` through `+14 days`, never hardcoded) with 4 daily showtimes (`10:15 AM`, `01:45 PM`, `06:30 PM`, `10:00 PM`) and past-showtime filtering.
- **8-Movie Demo Catalog + Custom Programming:** Ships with 8 movies (`Avengers: Doomsday`, `Avatar: Fire and Ash`, `The Fantastic Four: First Steps`, `Thunderbolts*`, `Captain America: Brave New World`, `Deadpool & Wolverine`, `Inside Out 2`, `Moana 2`) with unique verified official studio YouTube trailer IDs, reviews, watchlists, and a `Box Office` partner panel to program new movies.
- **Complete Transactional Checkout (`4. Preview` → `5. Ticket`):** Automatic 7-minute seat hold locks, best-available contiguous seat finder (`2`, `3`, `4` guests), F&B add-ons, promo codes (`HDFC15`, `RUPAY50`, `WELCOME100`, `POPCORN50`), optional Refund Shield (`₹49/ticket`), convenience fee (`₹35/ticket`) + `18% GST`, CineVerse Wallet balance with 5% cashback, guest validation, sandbox UPI/signed order verification (with pluggable Razorpay, Cashfree, and PhonePe adapters), cancellations/refunds, and ticket transfers.
- **Cross-Device QR Verification & Gate Scanner:** Generates ISO/IEC 18004 SVG QR codes encoding `<VITE_PUBLIC_APP_URL>/bookings/<BOOKING_ID>` (non-localhost enforced). Direct visits to `/bookings/:bookingCode` verify tickets across devices via the backend API and Firestore `ticket_passes` collection (non-PII fields only). Includes a staff-mode `GateScannerPanel` inside `Box Office`.

---

## 3. How CineVerse 3D Works

The app opens directly in **`2. Seat`** inside the 3D auditorium so visitors can experience the spatial hall immediately. First-time visitors also see a compact, dismissible **5-step onboarding guide** (`Explore the auditorium`, `Zoom and camera presets`, `Choose your seat`, `Inspect your seat`, `Experience your seat`) that can be reopened anytime via the **Guide** button in the header without resetting booking state. Users can step freely across **`1. Time` → `2. Seat` → `3. View` → `4. Preview` → `5. Ticket`**:

1. **Explore the available movies (`1. Time`):** Browse the 8-movie catalog (plus any partner-programmed titles), filter by city and venue tier, toggle watchlists, and read/submit audience reviews.
2. **Watch an official trailer on the virtual cinema screen:** Click **Watch Trailer** from any movie card (or the auditorium overlay) to frame the curved 3D screen and play the official studio YouTube trailer directly inside the theatre.
3. **Choose a date and showtime:** Pick any date from the rolling 15-day calendar and select an available slot (`10:15 AM`, `01:45 PM`, `06:30 PM`, or `10:00 PM`).
4. **Enter the interactive 3D auditorium (`2. Seat`):** Switch venues or tiers anytime and watch seat labels and INR prices update live.
5. **Rotate the 360° view and explore seats:** Drag to orbit 360°, zoom to inspect rows, use camera presets, or ask **AI Concierge** / **Best Available Seats** for center-axis picks.
6. **Select individual seats and preview Seat-Level POV (`3. View`):** Pick up to 8 seats, jump to `See From This Seat`, switch between selected seats, inspect viewing distance/angle/acoustic stats, and toggle **Upright / Lounge / Full Recliner** posture.
7. **Review category pricing & lock seats (`4. Preview`):** A 7-minute transactional hold locks your seats while you add snacks, apply promo codes, toggle Refund Shield or wallet credits, and fill guest details.
8. **Confirm booking & receive a scannable digital ticket (`5. Ticket`):** Complete the server-signed payment verification (sandbox UPI by default) to commit seats atomically and receive a digital ticket with a snack pickup code, cashback credit, and cross-device verification QR code (`/bookings/CV3D-XXXXXX`).

---

## 4. CineVerse 3D vs BookMyShow

BookMyShow is a mature, large-scale production ticketing platform covering vast nationwide cinema inventory, live events, and commercial payment infrastructure. CineVerse 3D is not intended to replace every operational aspect of a commercial marketplace; instead, it focuses on **solving spatial visualization and pre-booking confidence**.

| Dimension | Conventional 2D Booking (e.g., BookMyShow-style flows) | CineVerse 3D |
| :--- | :--- | :--- |
| **Seat Layout Visualization** | Traditional flat 2D row/column grid | Interactive 204-seat 3D curved-screen auditorium with automatic 2D fallback |
| **Theatre Exploration** | Static layout diagram | Unrestricted 360° camera orbit, zoom, and 6 camera presets |
| **Seat-View Understanding** | Distance inferred from row letters only | Individual seat-level POV with eye height, recline angles (`98°/115°/135°`), distance (m), off-center angle (°), and acoustic zone stats |
| **Trailer Experience** | Typically viewed in a separate modal, tab, or trailer page | Official YouTube trailers perspective-projected directly onto the virtual 3D cinema screen |
| **Booking Flow Focus** | Speed-optimized checkout across large regional catalogs | Exploration-first flow combining spatial preview, AI assistance, and transactional checkout |
| **Seat Selection Assistance** | Manual picking (or best-available helpers on some platforms) | Contiguous sweet-spot finder plus natural-language **AI Seat Concierge** that applies full plans directly into the 3D scene |

---

## 5. Technical Architecture & Technology Stack

Every technology below is verified directly from `package.json`, `server.ts`, and `src/`.

### Frontend & UI
- **React 19** (`react`, `react-dom`) — Component-based SPA state management and routing (`/bookings/:bookingCode` verification view and 5-step booking shell).
- **TypeScript 7** — End-to-end static typing across frontend, shared pure math/logic utilities, and Express backend.
- **Tailwind CSS 4** (`tailwindcss`, `@tailwindcss/vite`) — Utility-first styling, responsive layouts, and dark cinema theme.
- **Lucide React** (`lucide-react`) — Consistent icon system across controls, HUDs, modals, and checkout flows.

### 3D Rendering & Spatial Graphics
- **Three.js** (`three`) & **React Three Fiber 9** (`@react-three/fiber`) — Declarative WebGL scene graph, instanced 204-seat geometry (`InstancedSeats`), curved concave screen mesh, procedural Canvas2D screen textures, and ACES Filmic tone mapping.
- **Drei** (`@react-three/drei`) — 3D camera/scene helpers.
- **Custom Homography Projection (`src/utils/screenProjection.ts`, `ScreenProjectionBridge.tsx`)** — Projects the curved screen's world-space corners into CSS `matrix3d(...)` transforms for the sibling YouTube `<iframe>` plane.
- **Adaptive WebGL Detection (`src/utils/webgl.ts`)** — Detects missing WebGL, context loss, and software renderers (e.g., SwiftShader/llvmpipe) to balance frame pacing or switch to 2D seating mode.

### Backend & Server-Side
- **Express 4** (`express`) — Single-process full-stack server (`server.ts`) hosting REST API routes (`/api/*`), webhook verification, Vite middleware in development, and static `dist/` SPA fallback in production (port `3000` by default).
- **Node.js `crypto`** — HMAC-SHA256 signed order tokens, timing-safe signature comparisons, idempotency payload hashing, and CSPRNG hold/booking identifiers.
- **tsx** (`tsx`) — TypeScript execution for local development (`npm run dev`) and `node:test` unit test suites.

### Database & Persistent Storage
- **Embedded SQLite (`node:sqlite`, default)** — ACID transactional storage (`WAL` mode) for `seat_locks`, `bookings`, `payment_orders`, `idempotency_keys`, `wallet_state`, `wallet_transactions`, `custom_movies`, `movie_reviews`, and `watchlist`.
- **PostgreSQL (`pg`, optional)** — Auto-selected when `DATABASE_URL` is set (`SEAT_STORE_DRIVER=postgres`), supporting row-level transactional seat locking.
- **Firebase Cloud Firestore (`firebase`)** — Optional multi-device cloud synchronization for `showtimes`, private user `bookings`, non-PII QR verification `ticket_passes`, and `admins` lookup rules (`firestore.rules`).

### APIs, AI & Third-Party Integrations
- **Gemini API (`@google/genai`)** — Powers `POST /api/ai/concierge` when `GEMINI_API_KEY` is supplied, paired with a deterministic smart matchmaker fallback (`src/utils/concierge.ts`) so the concierge always works without external keys.
- **YouTube IFrame Embed API** — Plays verified official studio trailers inside the 3D screen overlay via `postMessage` playback commands with origin validation and error fallbacks.
- **Firebase Authentication** — Optional Google sign-in popup (`signInWithPopup`) for syncing personal ticket passes across devices.
- **QR Generation & Decoding (`src/utils/qrMatrix.ts`, `qrcode`, `jsqr`)** — Renders crisp ISO/IEC 18004 SVG QR codes with a 4-module quiet zone for mobile scanners.
- **Payment Adapter Layer (`src/lib/paymentAdapter.ts`)** — Defaults to `sandbox_upi` (zero external keys required, generates valid `upi://pay` intent URIs and signed tokens); includes provider adapters for **Razorpay**, **Cashfree**, and **PhonePe**.

### Tooling & Testing
- **Vite 8** (`vite`, `@vitejs/plugin-react`) — Fast bundling, asset handling, and dev middleware.
- **ESLint + Firebase Security Rules Plugin** (`eslint`, `@firebase/eslint-plugin-security-rules`) — Audits `firestore.rules`.
- **Built-in `node:test`** — 9 unit-test modules covering config normalization, payment signing/verification, seat-store ACID transactions, operations, screen projection homography, seating math, onboarding state helpers, and ticket verification.

---

## 6. Project Architecture

```mermaid
flowchart TD
    User["User (Desktop / Mobile Browser)"]
    Router["React 19 SPA (App.tsx)"]
    Verify["QR Verification View (/bookings/:id)"]
    Scene["3D Auditorium (Three.js / R3F)<br/>360° Orbit · Seat POV · Recline"]
    Fallback["2D Seating Fallback<br/>(BookingDrawer Seat Map)"]
    Trailer["Homography Overlay<br/>(YouTube IFrame matrix3d)"]
    Logic["Shared Domain Logic<br/>(seating · cameraPresets · concierge · screenProjection)"]
    API["Express 4 API Server (server.ts)<br/>Holds · Orders · Verify · AI · Gate Scan"]
    Store["ACID Seat Store Adapter<br/>SQLite (default) or PostgreSQL"]
    Cloud["Firebase Firestore & Auth<br/>(showtimes · bookings · ticket_passes)"]
    Gemini["Gemini API (@google/genai)<br/>+ Smart Matchmaker Fallback"]
    Pay["Payment Adapter<br/>sandbox_upi (default) / Razorpay / Cashfree / PhonePe"]
    Ticket["Digital Ticket & SVG QR<br/>(https://cineverse-3d-2.ai.studio/bookings/ID)"]

    User --> Router
    Router --> Verify
    Router --> Scene
    Scene -. "No WebGL / context lost" .-> Fallback
    Scene --> Trailer
    Router --> Logic
    Scene --> Logic
    Fallback --> Logic
    Router --> API
    Verify --> API
    Verify --> Cloud
    API --> Store
    API --> Gemini
    API --> Pay
    Router --> Cloud
    API --> Ticket
    Ticket -. "QR Scan" .-> Verify
```

### Core Backend API Endpoints (`server.ts`)

| Endpoint | Purpose |
| :--- | :--- |
| `GET /api/health` | Runtime health check, DB driver, active hold count, payment mode |
| `GET /api/state` | Non-PII occupancy map, active holds, custom movies, public reviews, watchlist |
| `GET /api/bookings/:bookingCode` | Cross-device ticket verification lookup (masked phone, no email) |
| `POST /api/holds` / `DELETE /api/holds/:holdId` | Acquire (7-min TTL) or release transactional seat holds |
| `POST /api/payments/create-order` | Validates seats/dates/promos/wallet server-side and returns HMAC-signed order |
| `POST /api/payments/verify` | Timing-safe verification; atomically commits seats, booking, and cashback |
| `POST /api/bookings/:bookingCode/cancel` | Releases booked seats and credits wallet/original refund |
| `POST /api/bookings/:bookingCode/transfer` & `POST /api/transfers/claim` | Secure peer-to-peer ticket transfer codes |
| `POST /api/gate/scan` | Staff QR entry validation (`VALID_ENTRY`, `ALREADY_SCANNED`, etc.) |
| `POST /api/ai/concierge` | Natural-language seat/movie recommendations with smart fallback |
| `GET /api/analytics` | Box office revenue, F&B, fees, GST, promos, and occupancy summary |
| `GET/POST /api/movies` & `/reviews` & `/api/watchlist/toggle` | Custom movie programming, verified buyer reviews, watchlist |
| `POST /api/demo/reset` | Strictly gated behind `ALLOW_DEMO_RESET=true`, `ADMIN_API_TOKEN`, and `confirmReset: "RESET"` |

---

## 7. Screenshots & Demo

- **Live Demo:** [https://cineverse-3d-2.ai.studio/](https://cineverse-3d-2.ai.studio/)
- **Sample Verification Route Format:** `https://cineverse-3d-2.ai.studio/bookings/<BOOKING_ID>`

### Movie Browsing & 15-Day Schedule (`1. Time`)

![CineVerse 3D Movie Browsing Interface](docs/screenshots/01-movie-browsing.png)
*Browse 8 movies across 4 cities, 3 INR venue tiers (`₹250–₹1,000`), a rolling 15-day schedule, and live showtime availability.*

### Interactive 3D Auditorium (`2. Seat`)

![CineVerse 3D Auditorium Overview](docs/screenshots/02-3d-auditorium.png)
*204-seat curved IMAX auditorium rendered with Three.js and React Three Fiber, paired with a synchronized 2D seat mini-map and instant camera presets.*

### 360° Auditorium Exploration

![CineVerse 3D Left Flank 360 View](docs/screenshots/03-360-experience.png)
*Free 360° orbit and preset angles (such as `Left Flank`) showing stadium risers, glowing aisle lighting, and recliner row depth.*

### Individual Seat-Level POV (`3. View`)

![CineVerse 3D Individual Seat POV](docs/screenshots/04-seat-pov.png)
*First-person sightline from seat `G10` in Full Recliner (`135°`) mode displaying viewing distance (`14.2 m`), off-center angle (`1°`), and acoustic sweet-spot score.*

### Official Trailer on the Virtual Cinema Screen

> *Manual capture pending:* `docs/screenshots/05-trailer-playback.png` is intentionally omitted here because automated headless capture environments trigger YouTube bot-verification or domain-embed restrictions. To complete the gallery, open the [Live Demo](https://cineverse-3d-2.ai.studio/) in a standard desktop browser, click **Watch Trailer**, wait for playback to start on the curved screen, and save the screenshot as `docs/screenshots/05-trailer-playback.png`.

### Seat Selection & Checkout Pricing (`4. Preview`)

![CineVerse 3D Checkout and Pricing Interface](docs/screenshots/06-booking-interface.png)
*7-minute transactional seat hold banner, Full Recliner posture summary, F&B add-ons, promo offers, Refund Shield, wallet credit, and itemized INR bill breakdown.*

---

## 8. Installation & Local Setup

### Prerequisites
- **Node.js 22+** (required for built-in `node:sqlite` support)
- **npm** (or compatible package manager)

### 1. Clone the Repository
```bash
git clone <your-repository-url>
cd CineVerse-3d-Movie-Booking
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment Variables
Copy `.env.example` to `.env` and adjust values as needed. The app runs locally out of the box using embedded SQLite (`SEAT_STORE_DRIVER=sqlite`), `sandbox_upi` payments, and the smart concierge fallback even without external API keys.

```bash
cp .env.example .env
```

Key variables from `.env.example`:

| Variable | Default / Required | Purpose |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` | Optional | Enables Gemini-backed replies in `POST /api/ai/concierge` (falls back to deterministic smart matchmaker if unset) |
| `APP_URL` | `https://cineverse-3d-2.ai.studio` (optional override) | Runtime hosting URL for self-referential links |
| `VITE_PUBLIC_APP_URL` | `https://cineverse-3d-2.ai.studio` | Public base URL encoded into generated booking QR codes (localhost URLs are automatically ignored) |
| `SEAT_STORE_DRIVER` | `sqlite` | Transactional DB driver: `sqlite` or `postgres` |
| `DATABASE_URL` | Optional | PostgreSQL connection string (auto-selects `postgres` with `FOR UPDATE` locking when set) |
| `SEAT_LOCK_DB_PATH` | Optional | Custom SQLite file path (defaults to `.cineverse-data/cineverse.sqlite`) |
| `PG_POOL_MAX` / `PG_SSL` | `10` / `false` | Optional PostgreSQL pool size and TLS flag |
| `PAYMENT_PROVIDER` | `sandbox_upi` | Payment adapter: `sandbox_upi`, `razorpay`, `cashfree`, or `phonepe` |
| `PAYMENT_SIGNING_SECRET` | Optional (ephemeral CSPRNG fallback) | HMAC-SHA256 signing secret for order tokens and webhooks |
| `UPI_MERCHANT_VPA` / `UPI_MERCHANT_NAME` | `cineverse3d@okhdfcbank` / `"CineVerse 3D Multiplex"` | Merchant details embedded in sandbox UPI intent URIs |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` / `RAZORPAY_WEBHOOK_SECRET` | Optional | Required only when `PAYMENT_PROVIDER=razorpay` |
| `ALLOW_DEMO_RESET` / `ADMIN_API_TOKEN` | `false` / empty | Guards `POST /api/demo/reset` in production |

### 4. Run Locally (Development)
Starts the Express API server with Vite SPA middleware on **`http://localhost:3000`**:
```bash
npm run dev
```

### 5. Build & Run Production Bundle
```bash
npm run build
NODE_ENV=production npm start
```
The production server serves static files from `dist/` and routes all SPA paths (including `/bookings/:bookingCode`) back to `dist/index.html`.

### 6. Type-Check, Rules Lint & Unit Tests
```bash
npm run lint
npx eslint firestore.rules
npx tsx --test src/config/appConfig.test.ts src/lib/paymentAdapter.test.ts src/lib/seatStoreAdapter.test.ts src/utils/onboarding.test.ts src/utils/operations.test.ts src/utils/screenProjection.test.ts src/utils/seating.test.ts src/utils/sprint4.test.ts src/utils/verification.test.ts
```

---

## 9. Project Structure

```text
.
├── server.ts                         # Express 4 API server, Vite middleware, production SPA fallback
├── index.html                        # HTML entry point & Google Fonts (Outfit, Plus Jakarta Sans, JetBrains Mono)
├── vite.config.ts                    # Vite 8 + React + Tailwind v4 build config
├── firestore.rules                   # Firestore access-control & schema validation rules
├── firebase-blueprint.json           # Firestore entity & collection documentation
├── firebase-applet-config.json       # Public Firebase Web SDK configuration
├── .env.example                      # Environment variable template (zero secrets)
├── public/                           # Static favicon asset
└── src/
    ├── App.tsx                       # Root 5-step booking workflow, modals, auth & /bookings/:id routing
    ├── config/
    │   └── appConfig.ts              # Public QR base URL normalization & booking-code parser
    ├── data/
    │   └── movies.ts                 # 8-movie catalog, official YouTube trailer metadata, 4 cities / 12 venues, 15-day schedule
    ├── components/
    │   ├── HeaderBar.tsx             # Movie/city/venue/date/showtime bar, step stepper & utility triggers (incl. Guide)
    │   ├── OnboardingGuide.tsx       # Dismissible, keyboard-accessible 5-step first-time user guide
    │   ├── TimeSelectionView.tsx     # 8-movie grid, 15-day calendar, reviews, watchlist & trailer actions
    │   ├── BookingDrawer.tsx         # Synchronized 2D seat mini-map, pricing summary & Best Available finder
    │   ├── SeatViewOverlay.tsx       # Seat POV HUD, recline angle controls & sightline stats
    │   ├── PreviewCheckoutView.tsx   # 7-min hold banner, F&B add-ons, promo codes, wallet & payment flow
    │   ├── TicketPassView.tsx        # Digital cinema pass, pickup code, cashback & actions
    │   ├── BookingQrCode.tsx         # ISO/IEC 18004 SVG QR renderer with 4-module quiet zone
    │   ├── BookingVerificationView.tsx # Cross-device /bookings/:bookingCode verification page
    │   ├── ConciergeDrawer.tsx       # AI Seat Concierge chat drawer & 1-click recommendation loader
    │   ├── BoxOfficeView.tsx         # Revenue analytics, movie programmer & staff GateScannerPanel
    │   ├── MyBookingsModal.tsx       # Booking history, wallet ledger, transfers & cancellation triggers
    │   ├── TrailerModal.tsx          # Trailer detail dialog, audience reviews & watchlist
    │   └── three/
    │       ├── AuditoriumCanvas.tsx  # R3F Canvas, camera preset bar, HUD & 2D WebGL fallback boundary
    │       ├── AuditoriumEnvironment.tsx # Curved screen, walls, risers, lighting & stage geometry
    │       ├── InstancedSeats.tsx    # Instanced 204-seat mesh with live hover/selection/booking colors
    │       ├── CameraRig.tsx         # Smooth 360° orbit, collision clamps & Seat POV transitions
    │       ├── ScreenProjectionBridge.tsx # World-to-screen matrix3d projection bridge (zero React re-renders)
    │       └── TrailerScreenOverlay.tsx   # YouTube IFrame overlay, controls bar & embed fallback card
    ├── lib/
    │   ├── bookingApi.ts             # Typed API client with conflict/hold/payment helpers
    │   ├── seatStoreAdapter.ts       # ACID SQLite & PostgreSQL adapters (locks, holds, idempotency, wallet)
    │   ├── paymentAdapter.ts         # Pluggable HMAC-signed payment gateway layer
    │   └── firebase.ts               # Firebase Auth & Firestore sync/verification helpers
    └── utils/
        ├── cameraPresets.ts          # 360° orbit math, Seat POV poses, recline configs & sweet-spot scorer
        ├── onboarding.ts             # 5-step guide definitions & safe localStorage helpers
        ├── screenProjection.ts       # Pure homography solver & YouTube URL helpers
        ├── seating.ts                # Seat coordinates, INR pricing, GST, promos, F&B & validation
        ├── concierge.ts              # Query parser & deterministic smart matchmaker fallback
        ├── operations.ts             # Refunds, cashback, transfers, reviews & gate scan logic
        ├── analytics.ts              # Box office revenue & occupancy aggregations
        ├── qrMatrix.ts               # Pure ISO/IEC 18004 QR matrix builder
        └── webgl.ts                  # Software WebGL detection, merged seat geometry & procedural screen art
```

---

## 10. Future Enhancements

The following capabilities are **not yet implemented** and represent realistic next steps:

- **Live commercial payment activation:** Complete live production checkout endpoints and webhook settlement for Razorpay, Cashfree, and PhonePe (currently `sandbox_upi` is active by default; Razorpay/Cashfree/PhonePe adapter hooks exist in `src/lib/paymentAdapter.ts`).
- **Multi-user real-time seat locks via WebSockets:** Push live held/booked updates instantly across concurrent browsers instead of polling on showtime switches and hold conflicts.
- **Physical mobile camera gate scanner:** Add in-browser camera QR scanning (`BarcodeDetector` / WebRTC) to `GateScannerPanel` alongside manual URL/code entry.
- **Real auditorium acoustic & seating layouts:** Support distinct 3D geometry templates per venue tier (small boutique screen vs. wide IMAX GT auditorium) and wheelchair-accessible seat indicators.
- **Real-world showtime & poster feeds:** Connect to licensed theatre chain APIs for live inventory, dynamic surge pricing, and official CDN posters.
- **Multi-language UI & accessibility presets:** Full localization (Hindi, Tamil, Telugu, Kannada) and keyboard-first 3D seat navigation.
- **Automated Playwright E2E CI pipeline:** Run booking, QR decoding, and mobile layout regression checks on every pull request.

---

## 11. Closing

> **"Don't just book a movie ticket. Experience your seat before you enter the cinema."**

### Topics
`threejs` `react-three-fiber` `webgl` `react` `typescript` `tailwindcss` `express` `sqlite` `postgresql` `firebase` `cinema-booking` `3d-visualization` `seat-pov` `qr-verification` `gemini-api`

---

Built as the **CineVerse 3D** project. Third-party movie titles, trademarks, and official studio trailers belong to their respective copyright holders.
