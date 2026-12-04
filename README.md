# SkyMate ✈️ AI-assisted flight booking

College major project: search, book, pay from a wallet and track flights, with an AI travel agent.

## Run it

Requires **Node.js 22.13+ (24 recommended)**, which provides the built-in `node:sqlite`.

```bash
npm install
cp .env.example .env.local   # optional: JWT_SECRET, GEMINI_API_KEY
npm run dev                  # http://localhost:3000
```

The SQLite database (`data/skymate.db`) is created and seeded automatically on first request.

- Demo login: **demo@skymate.app / demo123** (₹10,000 wallet, 2 saved travellers, 2 bookings)
- Reset the data: stop the server, then `npm run db:reset`

## Stack
Next.js 16 (App Router) · TypeScript · Tailwind CSS v4 · node:sqlite · jose JWT + bcryptjs · react-leaflet · Gemini (@google/genai) with an offline rule-based fallback.
