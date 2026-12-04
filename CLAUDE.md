# SkyMate: AI-assisted flight booking web app (college major project)

The demo is ~10 hours after the start, with about 4 hours of build time. Prioritise WORKING features over perfection. Never leave the app in a broken state: after every major step, run the dev build and fix the errors.

## Core features (priority order — these MUST work)
1. AI AGENT: a chat assistant that can search flights, pick one, AUTO-FILL the booking form, pay from the wallet and track flights, all from natural language. Example: "Book me a flight Delhi to Mumbai next Friday morning under ₹6000".
2. DATA FILLING: the agent (and a "Autofill from profile" button) fills passenger forms with a visible typing animation, field by field.
3. WALLET: balance, add money (mock UPI/card gateway), pay for bookings, refund on cancel, and a transaction ledger where every transaction is mapped to its booking PNR.
4. TRACKING: enter a PNR or flight number to see a live map with the plane moving along a curved route, a progress bar, status and ETA.
5. Flight search, results, booking, My Trips, and an e-ticket/boarding pass with a QR code.

## Tech stack (keep it simple and local; no paid services)
- Next.js (App Router) + TypeScript + Tailwind CSS
- SQLite via Prisma. If Prisma setup fights you for more than 10 minutes, switch to better-sqlite3 + simple SQL. Do not burn time here.
- Auth: simple email/password (bcrypt + signed httpOnly JWT cookie). Seed a demo user: demo@skymate.app / demo123
- Map: react-leaflet + OpenStreetMap tiles (load with dynamic import, ssr:false)
- QR: the `qrcode` package
- Icons: lucide-react. Animations: framer-motion (subtle only)
- AI: Google Gemini via the official @google/genai SDK with function calling. Read GEMINI_API_KEY and GEMINI_MODEL (default: a current Gemini Flash model) from .env.local. Check the installed SDK's actual API before writing code.
- AI FALLBACK: if there is no API key or the call fails, use a rule-based intent parser (regex + keyword matching for cities, dates like "tomorrow/next friday", budget, time of day). It must call the SAME tools, so the demo always works offline.

## Design system
- Font: IBM Plex Mono everywhere (next/font/google), weights 400/500/600/700
- Style: clean, modern, minimal. Lots of whitespace, 12–16px radius cards, soft shadows, thin 1px borders
- Palette (inspired by Skyscanner, Kayak, Booking.com, Google Flights, MakeMyTrip):
  - Primary deep navy: #05203C (headers, text, dark sections)
  - Sky blue: #0770E3 (primary buttons, links, active states)
  - Sunset orange: #FF690F (CTAs like "Book now", price highlights)
  - Sunshine yellow: #FEBB02 (badges: "Cheapest", "Fastest", wallet cashback)
  - Mint teal: #00A698 (success, on-time, landed)
  - Coral red: #E5484D (delays, errors)
  - Background: #F7F8FA, surface: #FFFFFF, border: #E6E8EC, muted text: #68707D
- Add the palette as Tailwind theme colors
- Images: use /public/images/hero.jpg, terminal.jpg, runway.jpg with a navy gradient overlay. If a file is missing, fall back to a navy→sky-blue gradient so nothing ever looks broken.
- Currency: INR (₹), Indian number formatting (en-IN)

## Data
- Airports: ~25 Indian airports (DEL, BOM, BLR, MAA, CCU, HYD, GOI, COK, AMD, PNQ, JAI, LKO, GAU, IXC, TRV, VNS, PAT, BBI, SXR, IXB, NAG, IDR, ATQ, CJB, VTZ) + ~10 international (DXB, SIN, BKK, LHR, JFK, DOH, KUL, CDG, FRA, NRT), each with IATA code, city, airport name and lat/lng
- Airlines: IndiGo, Air India, Akasa Air, SpiceJet, Air India Express, plus Emirates, Singapore Airlines and Qatar Airways for international routes. Each gets a brand colour and a simple circular logo badge with initials (no real logos).
- Flights: a DETERMINISTIC seeded generator. Same route + date gives the same results every time, with 8–15 flights per search. Duration from haversine distance at ~750 km/h + 30 min. Price from distance × airline factor × time-of-day factor, plus random variance. Include non-stop and 1-stop options, flight numbers like "6E 2134", and seats left.

## Pages
- / : hero with image, a big search widget (from, to, date, passengers, cabin), and a big AI prompt bar ("Ask SkyMate: 'Goa this weekend under ₹5000'"), plus popular routes cards
- /search : results with filters (price slider, stops, airlines, departure time buckets) and sort (cheapest/fastest/earliest). Badges: Cheapest, Fastest, Best.
- /book/[flightId] : passenger form, "Autofill from profile" button, simple seat map, price breakdown, pay with wallet
- /trips : my bookings. Each booking opens an e-ticket / boarding pass with a QR code and a cancel button.
- /track : search by PNR or flight number and show the live map
- /wallet : balance card, add money, transaction ledger
- /profile : saved travellers (name, DOB, gender, phone, email, passport optional). This is the data the agent autofills from.
- Floating AI agent button (bottom-right) on EVERY page that opens a side chat panel

## Rules
- Mobile responsive
- Loading skeletons, empty states and toast notifications
- Commit to git after each phase
- At the end of each phase, give a short "how to test this" list

## Phases
- PHASE 1: git + Next.js + Tailwind + font + palette + folders; DB schema (User, Traveller, Booking, WalletTransaction); seed (demo user, ₹10,000 wallet, 2 travellers, 2 past bookings); airports/airlines + flight generator + GET /api/flights/search; auth + navbar; landing + search results page.
- Later phases: booking + autofill, wallet, trips/e-ticket, tracking, AI agent.

## Implementation notes (kept up to date)
@AGENTS.md (Next.js 16.5: read node_modules/next/dist/docs before using unfamiliar APIs)

Status: PHASE 1 DONE. PHASE 2 DONE (booking, autofill, wallet payment, trips and boarding pass, cancel and refund). PHASE 3 DONE (wallet page, ledger, spend chart, cashback reversal). PHASE 4 DONE (tracking). PHASE 5 DONE (AI agent). PHASE 6 DONE (polish + demo prep).

Decisions that differ from the brief (and why):
- **DB = Node's built-in `node:sqlite`**, not Prisma or better-sqlite3. Prisma's install hung for more than 10 minutes, and better-sqlite3 crashed Turbopack on Windows ("failed to create junction point"). `node:sqlite` needs no native module, and every machine with Node 24 can run it. It logs an ExperimentalWarning, which is harmless.
  - `src/lib/db.ts`: `getDb()` singleton, `transaction(db, fn)`, row types. The DB is auto-created and auto-seeded at `data/skymate.db` (gitignored).
  - `npm run db:reset` wipes and reseeds (stop the dev server first on Windows).
- `cacheComponents: false` in next.config.ts, so pages using cookies are plain dynamic routes.
- Tailwind v4: tokens live in `@theme` in `src/app/globals.css`. Reusable classes are `@utility` (card, btn-primary, btn-cta, btn-ghost, input, label, chip), not `@layer components`.
- Next 16: `params`/`searchParams`/`cookies()` are async. Use the global `PageProps<"/route">`/`RouteContext<...>` types (run `npx next typegen` if tsc can't find them). Middleware is now `proxy.ts` (none yet).
- Never import a function from a "use client" file into a server component. Shared helpers go in `src/lib` (e.g. `buildSearchUrl` in `src/lib/urls.ts`).

Key modules:
- `src/lib/data/airports.ts`, `airlines.ts`: static data, `haversineKm`, `searchAirports`.
- `src/lib/flights.ts`: deterministic generator. Flight id = `FROM-TO-YYYYMMDD-<E|P|B|F>-<index>`; `getFlightById(id)` regenerates the flight statelessly. Also `computeBadges`, `priceCalendar`, `findFlightByNumber`.
- `src/lib/intent.ts`: rule-based parser (cities, dates, budget, time of day, pax, cabin, non-stop, sort). The landing AI bar uses it now; it becomes the agent's offline fallback later.
- `src/lib/auth.ts`: jose HS256 JWT in the httpOnly cookie `skymate_session`. Use `getSessionUser()`/`getSessionUserRow()` in route handlers. JWT_SECRET is read from env (with a dev fallback).
- `src/lib/seed.ts`: schema SQL plus demo seed (Aarav Sharma, ₹10,000 wallet, 2 travellers, 1 COMPLETED + 1 upcoming CONFIRMED booking, and a 5-row ledger ending at exactly ₹10,000). `fareBreakdown()` = base + 12% taxes + ₹199/pax fee.
- Money is stored as integer rupees. Wallet balance is `users.wallet_balance`; each wallet_transactions row stores balance_after and an optional booking_id.
- Client session: `SessionProvider`/`useSession()`. After any wallet change, dispatch `window.dispatchEvent(new Event(WALLET_EVENT))` so the navbar balance chip refreshes.
- APIs: /api/auth/{login,signup,logout,me}, /api/flights/search, /api/flights/[id], /api/airports.

Phase 2 modules:
- `src/lib/autofill.ts` (client): **the agent's form-filling API**. `fillBookingForm({travellerIndex, fields, contact?, travellerId?, speedMs?})` returns Promise<{ok, filled, reason?}>. Also `fillFromTraveller(i, savedTraveller, {withContact})`, `travellerToFields`, `cancelAutofill`, `isBookingFormOpen()` and the hook `useAutofillStore()` → {filling, activeKey, fill, cancel}. Requests made before the form mounts are queued for 20s. The form registers itself with `registerBookingForm(adapter)`. Field DOM ids come from `passengerFieldId(i, f)`/`contactFieldId(f)`. Hidden fields (passport on domestic flights) are skipped.
- `/book/[flightId]?pax=N&autofill=<travellerId>[,<id2>]`: the form types itself about 600ms after load. Logged-out users are redirected to /login?next=… with the query preserved.
- `src/lib/bookings.ts` (server): createBooking (validation, seats, balance re-check, DEBIT + 2% CASHBACK, all in one BEGIN IMMEDIATE transaction), cancelBooking (full REFUND, linked to the booking), topUpWallet, listBookings/getBookingByPnr → `BookingDTO` (display status UPCOMING/COMPLETED/CANCELLED, gate, terminal, boardingTime, linked transactions), listTravellers (primary traveller first), and `ApiError` + `apiErrorResponse`.
- `src/lib/pricing.ts` (shared): fareBreakdown, cashbackFor. `src/lib/validation.ts` (shared): passenger and contact rules (Indian 10-digit mobile, passport required on international flights). `src/lib/seats.ts` (shared): 20×A–F, deterministic `blockedSeats(flightId)` (about 40% taken) and `autoAssignSeats`.
- APIs: GET /api/travellers; GET /api/flights/[id]/seats; GET/POST /api/bookings (402 {shortfall}, 409 {seatTaken}, 422 {fieldErrors}); GET /api/bookings/[pnr]; POST /api/bookings/[pnr]/cancel; POST /api/wallet/topup {amount, method: UPI|CARD|NETBANKING, detail}.
- UI: `components/booking/BookingClient.tsx` (form, seat map, price summary, pay, success overlay → /trips/[pnr]?new=1), `components/wallet/AddMoneyDialog.tsx` (mock gateway, reusable on the wallet page), `components/trips/*` (TripsClient tabs, TicketClient, BoardingPass with QR via `qrcode`). "Download" uses window.print(), and the print CSS in globals.css hides .no-print, header and footer.
- Testing tip: run a second server with `DATABASE_PATH=data/test.db` so HTTP tests don't touch the demo DB that `npm run dev` is using.
- Build check: run `npm run build` from PowerShell (the Bash sandbox can't create the junctions Turbopack needs).

Phase 3 (wallet):
- New txn type **CASHBACK_REVERSAL** (an outflow; `isOutflow(type)` in seed.ts). On cancel, `cancelBooking` posts the full REFUND, then reverses the booking's net cashback: min(earned − already reversed, balance), so the wallet never goes negative. Both rows are linked to the same booking, in the same transaction. The API returns {refund, cashbackReversed, balance}.
- Schema migration in db.ts `migrate()`: if wallet_transactions' CHECK lacks CASHBACK_REVERSAL, the table is rebuilt (rename → create → copy → drop). It runs on open and once per module load, so a hot-reloaded dev server is fixed too. `WALLET_TABLE_SQL`/`WALLET_TXN_TYPES` live in seed.ts.
- Seed: 3 bookings (CANCELLED BOM→GOI about 80 days ago with refund + reversal; COMPLETED BLR→DEL; upcoming DEL→GOI for 2 pax) and 12 ledger rows across about 4 months (UPI and card top-ups). The UPI top-up 12 days ago is the balancing entry, so the balance ends at exactly ₹10,000. `npm run db:reset` reproduces it.
- GET /api/wallet → `walletSummary()`: balance, totals {added, spent, refunded, cashbackEarned, cashbackReversed, cashbackNet, netSpent}, monthly (last 6 months, spent vs refunded) and transactions (each with booking {pnr, from, to, flightNumber, status} via LEFT JOIN).
- UI: `components/wallet/WalletClient.tsx` (balance card, quick +₹500/1000/5000 chips, stats, ledger filters All/Added/Spent/Refunds/Cashback, PNR chips → /trips/[pnr]); `SpendChart.tsx` (plain SVG, coral = spent, sky = refunded; palette validated with the dataviz script; hover tooltip). `AddMoneyDialog` (the one gateway, also used by the booking shortfall box) takes `initialAmount`, shows a UPI QR, formats card fields, has a 1.5s processing step and a tick animation.
- Ledger colours: CREDIT mint, DEBIT coral, REFUND sky, CASHBACK yellow, CASHBACK_REVERSAL muted yellow with "−".
- Balance sync: dispatch WALLET_EVENT after any change. SessionProvider re-fetches /api/auth/me and broadcasts to other tabs (BroadcastChannel "skymate-wallet"), and also refreshes when the tab becomes visible. WalletClient reloads its ledger on WALLET_EVENT.

Phase 4 (tracking):
- **`src/lib/tracking.ts` is the single source of truth** (pure, client and server): `getFlightStatus(flight, nowMs, {delayMin?})` → {phase SCHEDULED|CHECKIN_OPEN(−3h)|BOARDING(−45m)|DEPARTED(first 8 min)|IN_AIR|LAYOVER|LANDED, label, detail, airborne, delayMin, scheduled/estimated departure and arrival (epoch ms), minutesToDeparture/Arrival, progress 0..1, position [lat,lng], pathIndex, heading, altitudeFt, speedKmh, distanceKm{covered,remaining,total}}. Other exports: `delayFor` (deterministic, ~35% of flights 5–25 min late), `routePath` (great circle, 100 points per leg, via the hub for 1-stop flights), `demoNow(flight, startedAt, realNow)` (starts at 30% of the trip at 60×, skipping a layover so the plane is airborne), `findFlightByNumberNear`, `findLiveFlights`, `formatDuration`. departureDate/arrivalDate live here (re-exported by bookings.ts).
- Routes: `src/lib/data/routes.ts` holds POPULAR_ROUTES (the landing page) and TRACKING_ROUTES (popular + long-haul, so 4 flights are live at every hour).
- APIs: GET /api/track?q=<PNR|flight no>[&date=] → {kind: booking|flight, flight, origin, destination, via, booking?, status}. On a miss: 404 {error, needsLogin, suggestions[]}. GET /api/track/live → {flights[{flight, origin, destination}]}.
- UI: `components/track/TrackClient.tsx` (search, recent-booking chips, 1s clock, side panel, demo switch, Live-right-now cards) and `TrackMap.tsx` (react-leaflet, loaded via next/dynamic ssr:false; solid sky = travelled, dashed grey = remaining; the plane divIcon is rotated in place with a CSS transition; tile errors show an "Offline map" badge over a navy grid background). `StatusPill`/`DelayChip` and `TripTrackWidget` (on upcoming /trips cards).
- URLs: /track?pnr=XXXXXX or /track?flight=AI%209000&date=YYYY-MM-DD. Cancelled bookings show a cancelled panel with a grey dashed route and no plane.

Phase 5 (AI agent):
- `src/lib/agent/types.ts`: the contract. AgentState {lastSearch, shownFlightIds, draft{flightId,travellerIds}, lastPnr, pending}, cards (flights, confirm_payment, wallet, trips, confirm_cancel, tracking, booked), actions (navigate, fillBookingForm, openAddMoney, refreshWallet), AgentResponse {text, cards, actions, mode gemini|offline, model?, state}.
- `src/lib/agent/tools.ts`: server tools run as the logged-in user: search_flights (fuzzy city via `resolveCity` in intent.ts, budget/time/non-stop filters relaxed in order if nothing matches, top 3 = cheapest/fastest/best), get_saved_travellers, start_booking (navigate with ?autofill= for 1 pax; navigate + fillBookingForm actions for several), prepare_payment, get_wallet, list_bookings, prepare_cancel, track_flight (lib/tracking). "1"/"second"/"cheapest" resolve against state.shownFlightIds. **No tool moves money**: the cards call the existing POST /api/bookings and /api/bookings/[pnr]/cancel.
- `src/lib/agent/offline.ts`: rule-based brain on top of parseIntent (greetings/help, wallet, cancel, track, trips, pay, "book the Nth/cheapest for me and Priya", search, one clarifying question for a missing destination, unknown cities like "Narnia").
- `src/lib/agent/run.ts`: @google/genai 3.x `ai.models.generateContent` loop, max 5 tool rounds, functionDeclarations with parametersJsonSchema, history = last 10 turns, timeout 12s, SDK retries off (attempts 1), one manual retry on 5xx. Model = GEMINI_MODEL; on 404/"not supported" it calls models.list() once and picks a flash-lite model first, then newest (skips live/tts/image/audio/…); cached in globalThis. 429 → offline for 60s. Any failure → offline brain re-runs from the original state (tools have no side effects). AGENT_FORCE_OFFLINE=true forces offline. If start_booking ran without prepare_payment, the payment card is added automatically. The key is redacted from logs.
- POST /api/agent {message, history, state} (401 when logged out; state is sanitised).
- UI: `components/agent/agentStore.ts` (sessionStorage "skymate-agent-v1", `openAgent(prompt?)`, `sendAgentMessage`, markCard, pushAssistant), `AgentPanel.tsx` (mounted in the root layout; FAB + 400px panel, full-screen on mobile; executes actions; brain badge; AddMoneyDialog), `AgentCards.tsx` (Confirm & Pay builds passengers from saved travellers; 402 → Add Money; success → "Booked!" card, WALLET_EVENT, and on /book/* routes to /trips/[pnr]?new=1). The home AiPromptBar opens the panel; "or just search →" keeps the old direct search.
- Gemini model verified with the user's key: gemini-3.5-flash-lite.

Phase 6 (polish + demo prep):
- Demo: `npm run demo` = db:reset → next build → next start (.env.local is loaded in production). The seeded wallet is exactly ₹25,000 (the balancing UPI top-up absorbs the difference). db:reset prints a clear message when the DB is locked by a running server.
- Layout fixes: the booking grid uses minmax(0,1fr) (no 375px overflow); TrackMap is `isolate z-0` (it was painting over the navbar) with scrollWheelZoom off; at ≥1024px the open chat panel adds `html.agent-open` → body padding-right 400px, so it never covers the Pay button.
- AddMoneyDialog resets amount/UPI/stage each time it opens (it stays mounted). A paid confirmation card freezes its before/after balance.
- /profile is a read-only saved-travellers view. /about has the overview, features, SVG architecture, stack and future scope. Branded not-found.tsx and error.tsx (Next 16 prop is `retry`, not reset). template.tsx does an opacity-only page fade (no transform, so fixed dialogs are unaffected). There's a global :focus-visible ring.
- Landing: HeroDecoration SVG over the gradient (public/images is empty; photos layer on top if added), AirlineStrip, HowItWorks (components/landing/LandingSections.tsx). The footer has links.
- Docs: README.md (setup/env/scripts), DEMO_SCRIPT.md (5–6 min click-path + troubleshooting).
