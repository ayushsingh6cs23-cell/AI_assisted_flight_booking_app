# SkyMate: AI-assisted flight booking

SkyMate is a college major project: a full-stack flight booking web app where you can book a flight just by asking for it. An AI agent searches flights, fills in the passenger form (you can watch it type), pays from a built-in wallet and tracks the flight live on a map. An offline rule-based brain keeps it working with no internet or no API key.

> Flights, prices and payments are **simulated**. No real money moves and no real airline is contacted.

## Features

- **AI agent "SkyMate"**: a chat panel on every page, powered by Google Gemini (3.5 Flash-Lite) with function calling over 8 server-side tools. Example: _"Book a flight from Delhi to Goa this Friday morning for me under ₹7000"_.
- **Animated autofill**: passenger forms type themselves field by field from saved travellers, driven by the agent or the "Autofill from profile" button.
- **Wallet**: balance, mock UPI/card/net-banking top-ups, pay for bookings, 2% cashback, full refund on cancel with cashback reversal, and a ledger in which every transaction maps to its booking PNR.
- **Live tracking**: search by PNR or flight number. The status (scheduled → check-in → boarding → in air → landed) is simulated from the clock, and a plane moves along a great-circle route. Includes a 60× "Simulate live flight" demo mode and a "Live right now" list.
- **Search and booking**: 35 airports, 8 airlines, a deterministic flight generator, filters and sorting, Cheapest/Fastest/Best badges, a seat map, an e-ticket/boarding pass with a QR code, and My Trips.
- **Offline AI fallback**: with no key, a 429, a 5xx, a 12-second timeout or no internet, a rule-based brain answers using the same tools and cards.
- **Safety**: the agent never moves money by itself. Payments and cancellations need a tap on a confirmation card, and prices are always recomputed on the server.

## Screenshots

> _Add screenshots before submission (e.g. `docs/screenshots/*.png`)._

| Landing | AI chat booking | Live tracking | Wallet ledger |
| --- | --- | --- | --- |
| _screenshot_ | _screenshot_ | _screenshot_ | _screenshot_ |

## Tech stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router), React 19, TypeScript |
| Styling | Tailwind CSS v4, IBM Plex Mono, framer-motion |
| Database | SQLite via Node's built-in `node:sqlite` (no native modules) |
| Auth | bcrypt hashes + signed httpOnly JWT cookie (`jose`) |
| AI | Google Gemini via `@google/genai` (function calling), rule-based fallback |
| Maps | react-leaflet + OpenStreetMap tiles (navy grid fallback offline) |
| Other | `qrcode`, `lucide-react`, `sonner` |

The architecture diagram is on the in-app **/about** page.

## Setup

**Requirements:** Node.js **24+** (for `node:sqlite`) and npm.

```bash
npm install
cp .env.example .env.local      # then edit .env.local (Windows: copy .env.example .env.local)
npm run db:reset                # create + seed the demo database
npm run dev                     # http://localhost:3000
```

For the presentation, use the production build instead (faster and more stable):

```bash
npm run demo                    # db:reset → next build → next start
```

### Environment variables (`.env.local`)

| Variable | Required | Description |
| --- | --- | --- |
| `GEMINI_API_KEY` | No | Google AI Studio key. Without it, the agent runs in offline mode. |
| `GEMINI_MODEL` | No | e.g. `gemini-3.5-flash-lite`. If the model is unavailable, a Flash-Lite model is picked automatically. |
| `JWT_SECRET` | Yes (prod) | Any long random string used to sign session cookies. |
| `AGENT_FORCE_OFFLINE` | No | `true` always uses the rule-based brain (no Gemini calls). |

`.env.local` is gitignored and is read by both `next dev` and `next start`.

### Demo login

- **Email:** `demo@skymate.app`
- **Password:** `demo123`
- **Data after reset:** wallet ₹25,000; travellers Aarav Sharma (you) and Priya Sharma; one upcoming DEL→GOI trip for 2, one completed and one cancelled trip; a 12-row ledger.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Development server on port 3000 |
| `npm run build` | Production build |
| `npm start` | Start the production build |
| `npm run demo` | Reset the demo data, build, then start in production mode |
| `npm run db:reset` | Wipe and re-seed `data/skymate.db` (stop the server first on Windows) |
| `npm run lint` | ESLint |

## Project structure

```
src/
  app/                  pages (/, /search, /book/[flightId], /trips, /track, /wallet, /profile, /about) and API routes
  components/           UI by feature (agent, booking, search, track, trips, wallet, layout, ui)
  lib/
    agent/              Gemini loop (run.ts), tools, offline brain, shared types
    flights.ts          deterministic flight generator
    tracking.ts         flight status/position engine (shared by UI, API and agent)
    bookings.ts         bookings, wallet transactions, refunds
    db.ts, seed.ts      node:sqlite connection, schema and demo seed
scripts/reset-db.ts     npm run db:reset
```

See **DEMO_SCRIPT.md** for the 5-minute presentation click-path.
