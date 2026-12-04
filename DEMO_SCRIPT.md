# SkyMate: 5–6 minute demo script

**Before you start (10 minutes ahead):**

1. Stop any running `npm run dev` (Ctrl+C), then run **`npm run demo`**. Wait for `Ready` and open http://localhost:3000.
2. Log in with **demo@skymate.app / demo123**. The navbar wallet should show **₹25,000**.
3. If the chat panel shows old messages, click **New chat**, then close it.
4. Keep two tabs ready: **Home** and **/about**. Zoom the browser to 100–110%.
5. Decide which brain to show. With a working Gemini key, the chat header badge reads **Gemini · 3.5-flash-lite**. If the Wi-Fi is unreliable, set `AGENT_FORCE_OFFLINE=true` in `.env.local` and rerun `npm run demo`; the flow is identical.

---

## 1. Landing page (0:00–0:30)

**Do:** Show the hero, the AI prompt bar, the airline strip and scroll to **How it works**.

**Say:** "SkyMate is an AI-assisted flight booking app. Instead of filling in filters, you just tell it where you want to go. It searches, fills in your details, pays from a wallet and tracks the flight live. These four steps are the whole demo: Ask, Autofill, Pay, Track."

## 2. AI chat booking with autofill (0:30–1:45)

**Do:** Scroll back up and type into the hero bar:
> `Book a flight from Delhi to Goa this Friday morning for me under 7000`

The chat panel slides in with flight cards (Cheapest / Fastest badges). If it hasn't already started booking, type `book the cheapest`.

**Say:** "The prompt went to our AI agent. Gemini understood the cities, the date ('this Friday'), the time of day and the budget, and called our `search_flights` tool. Now I ask it to book the cheapest one…"

**Do:** Point at the booking page: the form **types itself** field by field.

**Say:** "…the agent opened the booking page and is autofilling the passenger details from my saved profile. 'Me' means traveller #1. It can also do 'for me and Priya' for two travellers."

## 3. Pay from wallet (1:45–2:15)

**Do:** In the chat, show the **Confirm payment** card (total, wallet before → after, 2% cashback). Click **Confirm & Pay**.

**Say:** "The AI never spends money on its own. It prepares this confirmation card, and the payment happens only when I tap Confirm & Pay. The price is recomputed on the server. The debit and the cashback are written in one database transaction."

**Do:** Point at the navbar balance dropping and the **Booked! PNR …** message.

## 4. E-ticket with QR (2:15–2:35)

**Do:** The boarding pass opens automatically (or click **View ticket**). Show the QR code and the **Payments for this booking** list.

**Say:** "Here's the boarding pass with gate, seat and a QR code. Below it, every wallet transaction linked to this PNR is listed."

## 5. Live tracking with simulate (2:35–3:25)

**Do:** In the chat type `track it` → click **Open live map**. (Or use **Track flight** on the ticket.)

**Say:** "This flight is days away, so it shows 'Scheduled' with a countdown. Status, position, altitude and ETA come from one shared tracking engine that the agent uses too."

**Do:** Turn on **Simulate live flight**.

**Say:** "For the demo I can simulate the flight at 60× speed. It starts 30% into the trip, and you can watch the plane fly the great-circle route. The blue line is the part already flown, the dashed line is what's left, and altitude, speed and ETA update every second."

**Optional:** Scroll to **Live right now**. "These four flights are actually in the air right now, according to our schedule generator."

## 6. Wallet ledger mapping (3:25–4:05)

**Do:** Click the wallet chip in the navbar → **/wallet**. Show the balance card, the stats, the monthly chart and the ledger. Click a **PNR chip**.

**Say:** "Every rupee is mapped to a booking: top-ups, payments, cashback, refunds and cashback reversals, each with its running balance. Clicking a PNR chip opens that ticket."

## 7. Cancel with refund (4:05–4:35)

**Do:** Open the chat and type `cancel it` → **Confirm cancellation**.

**Say:** "Cancelling shows exactly what happens first: a full refund to the wallet, and the 2% cashback is reversed so nobody earns cashback on a cancelled trip. The ledger and balance update immediately."

## 8. Offline fallback (4:35–5:05)

**Do:** Turn off Wi-Fi (or show that the badge already reads **Offline mode**). In the chat type `What's my wallet balance?`, then `track my upcoming flight`.

**Say:** "If Gemini is unreachable, rate-limited, slow or the key is missing, SkyMate switches to a rule-based brain. It calls the same tools and returns the same cards, so the app never breaks. The map also falls back to a navy grid when the tiles can't load."

**Do:** Turn Wi-Fi back on.

## 9. Architecture (5:05–5:45)

**Do:** Open **/about** and scroll to **Architecture**.

**Say:** "It's one Next.js app. The React pages call API routes, which use SQLite through Node's built-in driver. The agent route runs a function-calling loop with Gemini 3.5 Flash-Lite and up to five tool rounds, and the offline brain is the fallback. Future scope: real flight data from Amadeus, Razorpay payments, notifications and multi-language voice."

---

## If something breaks

| Problem | What to do / say |
| --- | --- |
| **Gemini is down, slow or rate-limited** | Nothing to do: it falls back to **Offline mode** automatically (the badge shows it). After a 429 it stays offline for 60 seconds. To force offline for the rest of the demo, set `AGENT_FORCE_OFFLINE=true` in `.env.local` and restart. |
| **Map tiles don't load** | The map shows a navy grid with an "Offline map" badge. The route, airports and plane are still drawn. Keep going. |
| **"You're ₹X short"** | That's the shortfall path: click **Add ₹X**, choose UPI and pay (simulated). Business-class international flights always trigger it. |
| **The booking form didn't fill** | Click **Autofill from profile** on the booking page, then pay with the page's orange **Pay** button. |
| **The chat seems stuck or confused** | Click **New chat** and retry the exact prompt from step 2. |
| **The data looks messy after rehearsals** | Stop the server (Ctrl+C), then run `npm run demo` again: it resets to ₹25,000 and the seeded trips. |
| **`db:reset` says the database is in use** | A server is still running. Stop it with Ctrl+C and retry. |
| **Port 3000 is busy** | `npx next start -p 3001` (after `npm run db:reset && npm run build`). |
| **Logged out** | demo@skymate.app / demo123 (shown on the login page). |
