import type { Metadata } from "next";
import Link from "next/link";
import {
  Bot,
  Database,
  Globe,
  Languages,
  CreditCard,
  BellRing,
  MapPinned,
  PenLine,
  Plane,
  ShieldCheck,
  Sparkles,
  Wallet,
  WifiOff,
  Target,
} from "lucide-react";
import { PhotoBackdrop } from "@/components/ui/PhotoBackdrop";

export const metadata: Metadata = { title: "About the project" };

const FEATURES = [
  {
    icon: Bot,
    title: "AI booking agent",
    text: "A chat assistant built on Gemini function calling. It searches, picks a flight, opens the booking form, prepares payment, tracks and cancels, all from plain English, using 8 server-side tools.",
    tint: "bg-sky-50 text-sky",
  },
  {
    icon: PenLine,
    title: "Animated autofill",
    text: "Passenger forms type themselves field by field from saved travellers, driven by the agent or the 'Autofill from profile' button through one shared form-filling store.",
    tint: "bg-sunset-50 text-sunset",
  },
  {
    icon: Wallet,
    title: "Wallet with a mapped ledger",
    text: "Top-ups through a mock UPI/card gateway, payments, 2% cashback, refunds and cashback reversal. Every transaction is linked to its booking PNR and runs in a single SQL transaction.",
    tint: "bg-sunshine-50 text-[#9a6b00]",
  },
  {
    icon: MapPinned,
    title: "Live flight tracking",
    text: "Status is simulated from the clock (check-in, boarding, in air, landed) on a great-circle route, with altitude, speed, ETA and delays, plus a 60× 'simulate live flight' demo mode.",
    tint: "bg-mint-50 text-mint",
  },
  {
    icon: WifiOff,
    title: "Offline AI fallback",
    text: "With no API key, a rate limit, a timeout or no internet, a rule-based brain answers instead. It calls the same tools and returns the same cards, so the demo never breaks.",
    tint: "bg-coral-50 text-coral",
  },
  {
    icon: ShieldCheck,
    title: "Safe by design",
    text: "The agent can never move money by itself: payments and cancellations need an explicit tap on a confirmation card, and prices are always recomputed on the server.",
    tint: "bg-canvas text-navy",
  },
];

const STACK: Array<[string, string]> = [
  ["Framework", "Next.js 16 (App Router) · React 19 · TypeScript"],
  ["Styling", "Tailwind CSS v4 · IBM Plex Mono · framer-motion"],
  ["Database", "SQLite via Node's built-in node:sqlite (no native modules)"],
  ["Auth", "bcrypt password hashes · signed httpOnly JWT cookie (jose)"],
  ["AI", "Google Gemini 3.5 Flash-Lite via @google/genai (function calling)"],
  ["Maps", "react-leaflet + OpenStreetMap tiles, offline grid fallback"],
  ["Other", "qrcode (boarding pass) · lucide-react icons · sonner toasts"],
];

const FUTURE = [
  { icon: Globe, title: "Real flight data", text: "Replace the deterministic generator with live inventory and fares from an API such as Amadeus." },
  { icon: CreditCard, title: "Real payments", text: "Top up the wallet through a payment gateway such as Razorpay (UPI, cards, net banking) with webhooks." },
  { icon: BellRing, title: "Notifications", text: "Email/SMS/WhatsApp alerts for check-in, gate changes, delays and refunds." },
  { icon: Languages, title: "Multi-language voice", text: "Talk to SkyMate in Hindi and other Indian languages with speech-to-text and text-to-speech." },
];

export default function AboutPage() {
  return (
    <div>
      <PhotoBackdrop image="runway.jpg" className="relative overflow-hidden">
        <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 sm:py-20">
          <span className="chip bg-white/10 text-white ring-1 ring-white/20">
            <Sparkles className="h-3.5 w-3.5 text-sunshine" /> College major project
          </span>
          <h1 className="mt-4 text-3xl font-bold text-white sm:text-4xl">
            SkyMate: AI-assisted <span className="text-sunshine">flight booking</span>
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/75 sm:text-base">
            A full-stack web app where you can book a flight by simply asking for it. An AI agent searches, fills in the passenger form, pays from a
            built-in wallet and tracks the flight live, with an offline brain so it keeps working without the internet.
          </p>
        </div>
      </PhotoBackdrop>

      <div className="mx-auto max-w-5xl space-y-16 px-4 py-12 sm:px-6">
        {/* Problem */}
        <section className="grid gap-4 md:grid-cols-2">
          <div className="card p-6">
            <h2 className="flex items-center gap-2 font-bold">
              <Target className="h-5 w-5 text-coral" /> Problem statement
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              Booking a flight online still means filling many filters, comparing dozens of results and typing the same passenger details again and
              again. Payments, refunds and flight status are scattered across separate screens and apps.
            </p>
          </div>
          <div className="card p-6">
            <h2 className="flex items-center gap-2 font-bold">
              <Plane className="h-5 w-5 text-sky" /> Our solution
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              One sentence is enough. SkyMate understands the request, shows the three best options and books with saved travellers. The wallet
              keeps a ledger in which every rupee maps to a PNR, and the live map shows exactly where the plane is.
            </p>
          </div>
        </section>

        {/* Features */}
        <section>
          <h2 className="text-2xl font-bold">Key features</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, text, tint }) => (
              <div key={title} className="card p-5 transition hover:shadow-lift">
                <span className={`grid h-10 w-10 place-items-center rounded-xl ${tint}`}>
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-3 font-semibold">{title}</h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-muted">{text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Architecture */}
        <section id="architecture" className="scroll-mt-24">
          <h2 className="text-2xl font-bold">Architecture</h2>
          <p className="mt-1 text-sm text-muted">One Next.js app: React pages in the browser, API routes on the server, and a local SQLite database.</p>
          <div className="card mt-5 overflow-x-auto p-4">
            <ArchitectureDiagram />
          </div>
          <ul className="mt-4 grid gap-2 text-[13px] text-muted sm:grid-cols-2">
            <li>
              <b className="text-navy">Agent loop:</b> up to 5 tool rounds per message; the last 10 turns and compact tool results keep the free-tier
              quota low.
            </li>
            <li>
              <b className="text-navy">Fallback:</b> no key, 429, 5xx or a 12s timeout → the rule-based brain (60s cool-down after a rate limit).
            </li>
            <li>
              <b className="text-navy">Client actions:</b> the agent returns cards plus actions (navigate, fill the booking form, open Add Money), and
              the chat panel runs them in the browser.
            </li>
            <li>
              <b className="text-navy">Money safety:</b> only the existing booking/cancel endpoints move money, inside one{" "}
              <code className="text-navy">BEGIN IMMEDIATE</code> transaction.
            </li>
          </ul>
        </section>

        {/* Stack */}
        <section>
          <h2 className="text-2xl font-bold">Tech stack</h2>
          <div className="card mt-5 divide-y divide-line">
            {STACK.map(([k, v]) => (
              <div key={k} className="flex flex-col gap-1 px-5 py-3 sm:flex-row sm:gap-6">
                <span className="w-28 shrink-0 text-xs font-semibold uppercase tracking-wider text-muted">{k}</span>
                <span className="text-sm">{v}</span>
              </div>
            ))}
          </div>
          <p className="mt-3 flex items-center gap-2 text-xs text-muted">
            <Database className="h-3.5 w-3.5" /> Everything runs locally with no paid services. The Gemini free tier is optional.
          </p>
        </section>

        {/* Future */}
        <section>
          <h2 className="text-2xl font-bold">Future scope</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {FUTURE.map(({ icon: Icon, title, text }) => (
              <div key={title} className="flex gap-4 rounded-2xl border border-dashed border-line bg-surface p-5">
                <Icon className="mt-0.5 h-5 w-5 shrink-0 text-sky" />
                <div>
                  <h3 className="font-semibold">{title}</h3>
                  <p className="mt-1 text-[13px] leading-relaxed text-muted">{text}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-center gap-3 text-center">
          <Link href="/" className="btn-cta">
            Try it: search flights
          </Link>
          <Link href="/track" className="btn-ghost">
            Track a live flight
          </Link>
        </div>
      </div>
    </div>
  );
}

// ---------- architecture diagram (inline SVG, palette from the design system) ----------
type BoxProps = { x: number; y: number; w: number; h: number; title: string; lines: string[]; fill: string; stroke: string; titleColor?: string; dashed?: boolean };

function Box({ x, y, w, h, title, lines, fill, stroke, titleColor = "#05203C", dashed }: BoxProps) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={14} fill={fill} stroke={stroke} strokeWidth={1.5} strokeDasharray={dashed ? "6 5" : undefined} />
      <text x={x + 16} y={y + 28} fontSize={14} fontWeight={700} fill={titleColor}>
        {title}
      </text>
      {lines.map((l, i) => (
        <text key={i} x={x + 16} y={y + 52 + i * 18} fontSize={11.5} fill="#68707D">
          {l}
        </text>
      ))}
    </g>
  );
}

function Label({ x, y, text, anchor = "middle" }: { x: number; y: number; text: string; anchor?: "middle" | "start" | "end" }) {
  return (
    <text x={x} y={y} fontSize={10.5} fill="#0770E3" textAnchor={anchor} fontWeight={600}>
      {text}
    </text>
  );
}

function ArchitectureDiagram() {
  const arrow = { stroke: "#05203C", strokeWidth: 1.6, fill: "none", markerEnd: "url(#arr)" } as const;
  const both = { ...arrow, markerStart: "url(#arr-start)" } as const;
  return (
    <svg
      viewBox="0 0 960 560"
      className="mx-auto h-auto w-full min-w-[720px] max-w-[960px]"
      role="img"
      aria-labelledby="arch-title arch-desc"
      style={{ fontFamily: "var(--font-plex-mono), monospace" }}
    >
      <title id="arch-title">SkyMate architecture</title>
      <desc id="arch-desc">
        The browser UI talks to Next.js API routes, which read and write SQLite. The /api/agent route runs an agent loop that calls Gemini 3.5
        Flash-Lite with function calling; Gemini chooses tools that use the same server libraries. A rule-based offline brain is the fallback and
        calls the same tools.
      </desc>
      <defs>
        <marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
          <path d="M0 0 L10 5 L0 10 z" fill="#05203C" />
        </marker>
        <marker id="arr-start" viewBox="0 0 10 10" refX="1" refY="5" markerWidth="7" markerHeight="7" orient="auto">
          <path d="M10 0 L0 5 L10 10 z" fill="#05203C" />
        </marker>
        <marker id="arr-coral" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
          <path d="M0 0 L10 5 L0 10 z" fill="#E5484D" />
        </marker>
      </defs>

      {/* tier labels */}
      <text x={20} y={22} fontSize={11} fontWeight={700} fill="#68707D" letterSpacing={1.5}>
        CLIENT
      </text>
      <text x={350} y={22} fontSize={11} fontWeight={700} fill="#68707D" letterSpacing={1.5}>
        SERVER (NEXT.JS)
      </text>
      <text x={680} y={22} fontSize={11} fontWeight={700} fill="#68707D" letterSpacing={1.5}>
        DATA
      </text>

      {/* row 1: request path */}
      <Box x={20} y={36} w={260} h={140} title="Browser UI" lines={["React pages · search · booking", "Chat panel (agent cards)", "Autofill store · wallet", "Leaflet live map"]} fill="#EEF5FF" stroke="#0770E3" />
      <Box x={350} y={36} w={260} h={140} title="Next.js API routes" lines={["/api/flights  /api/bookings", "/api/wallet   /api/track", "/api/auth     /api/agent", "JWT cookie auth on every call"]} fill="#FFFFFF" stroke="#05203C" />
      <Box x={680} y={36} w={260} h={140} title="SQLite (node:sqlite)" lines={["users · travellers", "bookings", "wallet_transactions → PNR", "BEGIN IMMEDIATE transactions"]} fill="#FFF8E6" stroke="#FEBB02" />

      <line x1={284} y1={106} x2={346} y2={106} {...both} />
      <Label x={315} y={98} text="fetch/JSON" />
      <line x1={614} y1={106} x2={676} y2={106} {...both} />
      <Label x={645} y={98} text="SQL" />

      {/* row 2: agent */}
      <Box x={350} y={262} w={260} h={120} title="AI agent loop" lines={["POST /api/agent", "≤ 5 tool rounds · 12s timeout", "returns text + cards + actions"]} fill="#FFFFFF" stroke="#0770E3" titleColor="#0770E3" />
      <Box x={20} y={262} w={260} h={120} title="Gemini 3.5 Flash-Lite" lines={["Google AI Studio (@google/genai)", "function calling", "auto model discovery on 404"]} fill="#EEF5FF" stroke="#0770E3" />
      <Box x={680} y={262} w={272} h={120} title="Agent tools (8)" lines={["search_flights · start_booking", "prepare_payment · get_wallet", "list_bookings · prepare_cancel", "track_flight · get_saved_travellers"]} fill="#E6F7F5" stroke="#00A698" />

      <line x1={480} y1={180} x2={480} y2={258} {...arrow} />
      <line x1={284} y1={322} x2={346} y2={322} {...both} />
      <Label x={315} y={314} text="tool calls" />
      <line x1={614} y1={322} x2={676} y2={322} {...arrow} />
      <Label x={645} y={314} text="execute" />
      <line x1={810} y1={258} x2={810} y2={180} {...arrow} />
      <Label x={818} y={224} text="same server libs" anchor="start" />
      {/* actions back to the browser */}
      <path d="M350 292 C 300 240, 190 230, 150 180" {...arrow} strokeDasharray="4 4" />
      <Label x={292} y={206} text="navigate · autofill" />

      {/* row 3: fallback */}
      <Box
        x={350}
        y={436}
        w={260}
        h={104}
        title="Offline rule-based brain"
        lines={["intent parser: cities, dates,", "budget, time of day, PNRs"]}
        fill="#FFF1F1"
        stroke="#E5484D"
        titleColor="#E5484D"
        dashed
      />
      <line x1={480} y1={386} x2={480} y2={432} stroke="#E5484D" strokeWidth={1.6} strokeDasharray="5 4" markerEnd="url(#arr-coral)" />
      <text x={488} y={414} fontSize={10.5} fill="#E5484D" fontWeight={600}>
        fallback: no key · 429 · timeout
      </text>
      <path d="M614 488 C 720 488, 810 460, 810 386" stroke="#E5484D" strokeWidth={1.6} fill="none" strokeDasharray="5 4" markerEnd="url(#arr-coral)" />
      <text x={690} y={510} fontSize={10.5} fill="#E5484D" fontWeight={600}>
        same tools
      </text>
    </svg>
  );
}
