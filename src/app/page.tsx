import Link from "next/link";
import { Bot, MapPinned, ShieldCheck, Sparkles, Wallet, Zap } from "lucide-react";
import { PhotoBackdrop } from "@/components/ui/PhotoBackdrop";
import { SearchWidget } from "@/components/search/SearchWidget";
import { AiPromptBar } from "@/components/search/AiPromptBar";
import { PopularRoutes } from "@/components/search/PopularRoutes";
import { AirlineStrip, HeroDecoration, HowItWorks } from "@/components/landing/LandingSections";

const FEATURES = [
  { icon: Bot, title: "AI travel agent", text: "Say “Delhi to Mumbai next Friday morning under ₹6000” and SkyMate searches, picks and books for you.", color: "text-sky bg-sky-50" },
  { icon: Zap, title: "Instant autofill", text: "Passenger details fill themselves from your saved travellers, field by field.", color: "text-sunset bg-sunset-50" },
  { icon: Wallet, title: "One-tap wallet", text: "Pay from your SkyMate wallet, get instant refunds and see every rupee mapped to a PNR.", color: "text-navy bg-sunshine-50" },
  { icon: MapPinned, title: "Live tracking", text: "Enter a PNR or flight number and watch your plane move along its route in real time.", color: "text-mint bg-mint-50" },
];

export default function HomePage() {
  return (
    <>
      {/* Hero */}
      <PhotoBackdrop image="hero.jpg" className="relative overflow-hidden">
        <HeroDecoration />
        <div className="relative mx-auto max-w-7xl px-4 pb-28 pt-14 sm:px-6 sm:pt-20">
          <div className="max-w-3xl">
            <span className="chip bg-white/10 text-white ring-1 ring-white/20">
              <Sparkles className="h-3.5 w-3.5 text-sunshine" /> AI-assisted flight booking
            </span>
            <h1 className="mt-5 text-3xl font-bold leading-tight text-white sm:text-5xl">
              Tell SkyMate where.
              <br />
              <span className="text-sunshine">It does the rest.</span>
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-white/75 sm:text-base">
              Search 35 airports and 8 airlines, book in seconds, pay from your wallet and track your flight live, or just ask in plain English.
            </p>
          </div>
          <div className="mt-8 max-w-3xl">
            <AiPromptBar />
          </div>
        </div>
      </PhotoBackdrop>

      {/* Search widget overlapping the hero */}
      <section className="relative z-10 mx-auto -mt-16 max-w-7xl px-4 sm:px-6">
        <div className="card p-4 shadow-lift sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold">Search flights</h2>
            <span className="chip bg-sunshine-50 text-navy">One way</span>
          </div>
          <SearchWidget />
        </div>
      </section>

      <AirlineStrip />

      <HowItWorks />

      {/* Popular routes */}
      <section className="mx-auto mt-20 max-w-7xl px-4 sm:px-6">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold sm:text-2xl">Popular routes</h2>
            <p className="mt-1 text-sm text-muted">Live fares for tomorrow. Tap a route to see every flight.</p>
          </div>
        </div>
        <PopularRoutes />
      </section>

      {/* Features */}
      <section className="mx-auto mt-16 max-w-7xl px-4 sm:px-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map(({ icon: Icon, title, text, color }) => (
            <div key={title} className="card p-6">
              <span className={`grid h-11 w-11 place-items-center rounded-xl ${color}`}>
                <Icon className="h-5 w-5" />
              </span>
              <h3 className="mt-4 font-semibold">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">{text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Photo bands */}
      <section className="mx-auto mt-16 grid max-w-7xl gap-4 px-4 sm:px-6 md:grid-cols-2">
        <PhotoBackdrop image="terminal.jpg" overlay="soft" className="flex min-h-64 flex-col justify-end rounded-2xl p-7">
          <ShieldCheck className="h-7 w-7 text-mint" />
          <h3 className="mt-3 text-xl font-bold text-white">Instant refunds to your wallet</h3>
          <p className="mt-1 max-w-sm text-sm text-white/75">Cancel a trip and the refund lands in your SkyMate wallet in seconds, linked to your PNR.</p>
          <Link href="/wallet" className="mt-4 w-fit text-sm font-semibold text-sunshine hover:underline">Open wallet →</Link>
        </PhotoBackdrop>
        <PhotoBackdrop image="runway.jpg" overlay="soft" className="flex min-h-64 flex-col justify-end rounded-2xl p-7">
          <MapPinned className="h-7 w-7 text-sunshine" />
          <h3 className="mt-3 text-xl font-bold text-white">Follow every flight, live</h3>
          <p className="mt-1 max-w-sm text-sm text-white/75">A moving plane on a real map, with progress, status and ETA. Share it with whoever is picking you up.</p>
          <Link href="/track" className="mt-4 w-fit text-sm font-semibold text-sunshine hover:underline">Track a flight →</Link>
        </PhotoBackdrop>
      </section>
    </>
  );
}
