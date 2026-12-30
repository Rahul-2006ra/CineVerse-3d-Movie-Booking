# CineVerse 3D

> **Don't just book a movie ticket. Preview your seat before you enter the cinema.**

**CineVerse 3D** is an interactive, browser-based 3D movie ticket booking app. Instead of guessing from a flat grid of boxes, you can step inside a virtual cinema hall, look around in 360°, sit in any seat to see the screen from that exact angle, watch official movie trailers on the big curved screen, and complete a full demo booking with a scannable QR ticket.

[![Live Demo](https://img.shields.io/badge/Live_Demo-cineverse--3d--2.ai.studio-06b6d4?style=for-the-badge)](https://cineverse-3d-2.ai.studio/)
[![GitHub Repo](https://img.shields.io/badge/GitHub-Repository-181717?style=for-the-badge&logo=github)](https://github.com/Rahul-2006ra/CineVerse-3d-Movie-Booking)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![Three.js](https://img.shields.io/badge/Three.js-3D_Cinema-000000?style=for-the-badge&logo=threedotjs&logoColor=white)](https://threejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

> **Try it now:** [https://cineverse-3d-2.ai.studio/](https://cineverse-3d-2.ai.studio/)  
> **Note:** This is a working demo application. All checkout payments are simulated — no real money is charged.

---

## Project Links

| Resource | Link |
| :--- | :--- |
| **Live Application** | [cineverse-3d-2.ai.studio](https://cineverse-3d-2.ai.studio/) |
| **GitHub Repository** | [github.com/Rahul-2006ra/CineVerse-3d-Movie-Booking](https://github.com/Rahul-2006ra/CineVerse-3d-Movie-Booking) |
| **Ticket Verification Format** | `https://cineverse-3d-2.ai.studio/bookings/<BOOKING_ID>` |

---

## The Problem

Booking movie tickets online today usually means staring at a flat 2D grid of small squares. That leaves moviegoers guessing about things that actually matter:

- **How far away is the screen?** A back row can feel distant, while a front row can strain your neck.
- **Is a side seat too angled?** Flat boxes do not show screen curvature or side viewing angles.
- **Is a recliner worth the extra money?** Price labels alone do not show how different seats feel.
- **Switching tabs for trailers:** Checking a movie's trailer pulls you away from seat selection.

---

## Our Solution

**CineVerse 3D** brings the cinema hall right into your browser — no app download or VR headset needed:

- **Explore before you pay:** Walk into a realistic **204-seat 3D auditorium** immediately when you open the app.
- **See your exact view:** Switch to first-person **Seat View** to check distance, viewing angle, and recliner comfort from any seat.
- **Watch trailers inside the theatre:** Play official studio YouTube trailers right on the curved virtual screen.
- **Book with confidence:** Enjoy a smooth five-step flow with live seat locking, clear pricing, snacks, offers, and a verifiable QR e-ticket.

---

## Key Features & Benefits

| Feature | Why It Matters |
| :--- | :--- |
| **Interactive 3D Auditorium** | Explore a curved-screen cinema hall with 204 seats across 12 sloped rows (`A–J` standard/executive, `K–L` recliners). |
| **360° Camera & Quick Presets** | Drag to look around freely, scroll/pinch to zoom, or jump instantly to `360° Overview`, `Front / Stage`, `Back Balcony`, `Left Flank`, `Right Flank`, or your selected seat. |
| **Seat-Level View (`3. View`)** | Check the screen from your exact seat with live distance (`m`), off-center angle (`°`), comfort score, and acoustic zone — plus **Upright (98°)**, **Lounge (115°)**, and **Full Recliner (135°)** angles. |
| **Trailers on the Cinema Screen** | Watch official studio trailers right on the curved virtual screen, with play/pause, mute/unmute, audio enabled by default when your browser permits, and a direct YouTube fallback link. |
| **Synced 3D & 2D Seat Selection** | Click seats in 3D or on the familiar 2D seat map — both stay synced instantly (up to 8 seats per booking). Use **Best Available Seats** to auto-pick 2–4 seats together. |
| **First-Time 5-Step Guide** | A short, friendly walkthrough opens automatically on your first visit and can be reopened anytime using the **Guide** button. |
| **Automatic 2D Fallback** | If a device cannot run 3D graphics smoothly, CineVerse 3D keeps working seamlessly in interactive 2D mode. |

### More Helpful Features

- **8 Featured Movies:** Browse *Avengers: Doomsday*, *Avatar: Fire and Ash*, *The Fantastic Four: First Steps*, *Thunderbolts\**, *Captain America: Brave New World*, *Deadpool & Wolverine*, *Inside Out 2*, and *Moana 2* — each with a verified official trailer, ratings, watchlist button, and audience reviews.
- **AI Seat Concierge:** Type what you want in plain English (for example, budget, group size, or recliner preference) and apply smart movie and seat suggestions in one click.
- **Rolling 15-Day Schedule:** Always shows today through the next 14 days with 4 daily showtimes (`10:15 AM`, `01:45 PM`, `06:30 PM`, `10:00 PM`), automatically hiding past showtimes.
- **7-Minute Seat Hold:** Selected seats are temporarily locked while you finish checkout so no one else can grab them.
- **Snacks, Offers & Wallet:** Add popcorn/nachos combos, apply demo promo codes, earn **5% CineVerse Cash** cashback on demo bookings, or turn on **Refund Shield**.
- **My Bookings, Refunds & Transfers:** View past bookings, cancel eligible tickets at least 30 minutes before showtime, or generate a transfer code to share a ticket.
- **Box Office & Staff Entry Check:** Check revenue/occupancy stats, add custom demo shows, and validate booking IDs or QR links in **Gate Scanner (Staff)** mode.
- **QR Ticket Verification:** Every confirmed booking gets a `CV3D-XXXXXX` code and scannable QR pass that verifies across devices while hiding full guest phone numbers.

---

## How It Works (User Workflow)

The app opens directly inside the live 3D hall (`2. Seat`), so you can start exploring right away. You can move freely across all five sections in the top bar:

| Step | Section | What You Do |
| :---: | :--- | :--- |
| **1** | **`1. Time`** | Pick a movie, choose a city and cinema, watch a trailer, pick a date (next 15 days), and choose a showtime. |
| **2** | **`2. Seat`** | Rotate around the 3D auditorium, try camera presets, and pick up to 8 seats in 3D or on the 2D seat map. |
| **3** | **`3. View`** | Step into **Seat View** to check the screen angle, viewing distance, trailer on the virtual screen, and recliner angles. |
| **4** | **`4. Preview`** | Review your 7-minute seat hold, add snacks or promo codes, enter guest details, and finish the simulated checkout. |
| **5** | **`5. Ticket`** | Get your booking confirmation (`CV3D-XXXXXX`), scannable QR ticket pass, print/share options, and cross-device verification link. |

---

## Ticket Categories, Venues & Pricing

CineVerse 3D covers **4 cities** (`Bengaluru`, `Mumbai`, `Hyderabad`, `Delhi NCR`) × **3 cinema tiers** (**12 venues** total), all in Indian Rupees (`₹`):

| Venue Tier | Standard / Front–Mid (Rows A–J) | Recliner Deck (Row K / Row L) |
| :--- | :--- | :--- |
| **Local Multiplex** | `₹250` (Front/Mid) · `₹300` (Prime) | `₹500` / `₹500` |
| **Premium Recliner** | `₹300` (Standard) | `₹550` (Lounge) · `₹600` (Lounge+) |
| **Luxury Mall Lounge** | `₹800` (Executive) | `₹1,000` (Gold Recliner) |

**Other Checkout Options (Demo):**
- **Convenience Fee:** `₹35` per ticket + **18% GST** on the convenience fee
- **Optional Refund Shield:** `₹49` per ticket
- **Wallet Cashback:** **5%** earned in CineVerse Cash on completed demo bookings
- **Snacks & Combos:** Classic Salted Popcorn (`₹220`) · Caramel Popcorn & Coke Combo (`₹380`) · Nachos with Warm Cheese (`₹260`)
- **Demo Promo Codes:** `HDFC15` (15% off, up to `₹150`) · `RUPAY50` (flat `₹50` off) · `WELCOME100` (`₹100` off orders `₹700+`) · `POPCORN50` (`₹50` off with snacks)

---

## What Makes CineVerse 3D Different?

| Aspect | Traditional 2D Booking Apps | CineVerse 3D |
| :--- | :--- | :--- |
| **Seat Map** | Flat grid of squares | Interactive 204-seat 3D auditorium + synced 2D map |
| **Checking the View** | Guess from row letters | First-person view from each seat with distance & angle stats |
| **Recliner Preview** | Text label only | Try `98°`, `115°`, and `135°` postures right in the view |
| **Trailer Discovery** | Separate page or pop-up | Plays directly on the curved 3D cinema screen |
| **First-Time Help** | Usually none | Guided 5-step walkthrough inside the live hall |
| **Seat Guidance** | Manual picking | Best Available Seats finder + AI Seat Concierge |

*(Commercial platforms like BookMyShow excel at massive real-world theatre networks and live payment processing. CineVerse 3D focuses on reinventing seat discovery and pre-booking confidence.)*

---

## Screenshots

### 1. Movie Browsing & 15-Day Schedule (`1. Time`)
![CineVerse 3D Movie Browsing Interface](docs/screenshots/01-movie-browsing.png)
*Choose from 8 featured movies, switch cities and venue tiers (`₹250–₹1,000`), browse the next 15 days, and check live showtime availability.*

### 2. Interactive 3D Auditorium (`2. Seat`)
![CineVerse 3D Auditorium Overview](docs/screenshots/02-3d-auditorium.png)
*The main 204-seat curved-screen hall paired with a live, synchronized 2D seat map and one-click camera preset buttons.*

### 3. 360° Hall Exploration
![CineVerse 3D Left Flank 360 View](docs/screenshots/03-360-experience.png)
*Rotate smoothly or pick preset views (like `Left Flank`) to inspect aisle lighting, row height, and recliner depth from any side.*

### 4. First-Person Seat View (`3. View`)
![CineVerse 3D Individual Seat POV](docs/screenshots/04-seat-pov.png)
*See the exact screen perspective from your seat (for example, `G10` in Full Recliner `135°` mode) along with distance, viewing angle, and comfort score.*

### 5. Official Trailers on the Virtual Cinema Screen
> To see a live trailer on the curved screen, open the [Live Demo](https://cineverse-3d-2.ai.studio/) in your browser and click **Watch Trailer** on any movie card or inside the auditorium. *(An automated screenshot is omitted because YouTube restricts embedded playback in automated headless browsers.)*

### 6. Seat Hold & Checkout Summary (`4. Preview`)
![CineVerse 3D Checkout and Pricing Interface](docs/screenshots/06-booking-interface.png)
*Clear checkout screen with the 7-minute seat-hold countdown, snacks, promo codes, Refund Shield, wallet credit, and full INR price breakdown.*

---

## Technology Stack

| Area | Tools Used |
| :--- | :--- |
| **Interface & Design** | React 19, TypeScript, Tailwind CSS 4, Lucide Icons |
| **3D Cinema Experience** | Three.js, React Three Fiber, Drei |
| **Backend & Database** | Express 4 (Node.js), SQLite (default) or PostgreSQL |
| **Cloud & Extras** | Firebase Firestore (cross-device ticket verification), Gemini API (optional AI Concierge with built-in fallback), YouTube IFrame API, QR codes |
| **Build & Testing** | Vite 8, ESLint, Node built-in test runner (`67` automated unit tests across `9` test files) |

---

## Run It Locally

Requires **Node.js 22+**.

```bash
# 1. Clone the repository
git clone https://github.com/Rahul-2006ra/CineVerse-3d-Movie-Booking.git
cd CineVerse-3d-Movie-Booking

# 2. Install packages
npm install

# 3. Create your local environment file (optional keys — works out of the box)
cp .env.example .env

# 4. Start the app on http://localhost:3000
npm run dev
```

*No external database or API keys are required to run locally — the app starts with built-in SQLite storage, simulated demo checkout, and the built-in smart concierge.*

To build for production or run checks:

```bash
npm run build
npm run lint
```

---

## Future Improvements

- Live commercial payment gateway activation (Razorpay, Cashfree, or PhonePe)
- Real-time multi-user seat sync using WebSockets
- Live camera QR scanning inside the Staff Gate Scanner
- Unique 3D auditorium shapes for each cinema tier
- Regional language options and live cinema inventory feeds

---

Built for **CineVerse 3D** · Third-party movie titles, trademarks, and official studio trailers belong to their respective owners.
