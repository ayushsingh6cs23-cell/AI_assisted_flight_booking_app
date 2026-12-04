import { CreditCard, MapPinned, MessageSquareText, PenLine } from "lucide-react";
import { AIRLINES } from "@/lib/data/airlines";
import { AirlineLogo } from "@/components/ui/primitives";

const STEPS = [
  {
    icon: MessageSquareText,
    title: "Ask SkyMate",
    text: "“Book Delhi to Goa this Friday morning under ₹7,000.” The agent finds the cheapest, fastest and best options.",
    tint: "bg-sky-50 text-sky",
  },
  {
    icon: PenLine,
    title: "Autofill",
    text: "Pick one and watch the passenger form type itself from your saved travellers, field by field.",
    tint: "bg-sunset-50 text-sunset",
  },
  {
    icon: CreditCard,
    title: "Pay from wallet",
    text: "Confirm on the card to pay from your SkyMate wallet. You get 2% cashback, and every rupee is mapped to a PNR.",
    tint: "bg-sunshine-50 text-[#9a6b00]",
  },
  {
    icon: MapPinned,
    title: "Track live",
    text: "Follow the plane across the map with status, ETA, altitude and speed, from check-in to landing.",
    tint: "bg-mint-50 text-mint",
  },
];

export function HowItWorks() {
  return (
    <section className="mx-auto mt-20 max-w-7xl px-4 sm:px-6">
      <div className="text-center">
        <p className="text-xs font-semibold uppercase tracking-widest text-sky">How it works</p>
        <h2 className="mt-2 text-2xl font-bold sm:text-3xl">From a sentence to a seat in four steps</h2>
      </div>
      <ol className="relative mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* connector line behind the step numbers (desktop) */}
        <span aria-hidden className="absolute left-[12%] right-[12%] top-6 hidden border-t-2 border-dashed border-line lg:block" />
        {STEPS.map(({ icon: Icon, title, text, tint }, i) => (
          <li key={title} className="card relative p-6 transition hover:-translate-y-0.5 hover:shadow-lift">
            <div className="flex items-center gap-3">
              <span className={`relative grid h-12 w-12 place-items-center rounded-2xl ${tint}`}>
                <Icon className="h-5 w-5" />
                <span className="absolute -right-1.5 -top-1.5 grid h-5 w-5 place-items-center rounded-full bg-navy text-[10px] font-bold text-white ring-2 ring-surface">
                  {i + 1}
                </span>
              </span>
              <h3 className="font-bold">{title}</h3>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-muted">{text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function AirlineStrip() {
  return (
    <section className="mx-auto mt-16 max-w-7xl px-4 sm:px-6">
      <div className="card flex flex-col items-center gap-5 px-5 py-6 lg:flex-row lg:justify-between">
        <p className="shrink-0 text-xs font-semibold uppercase tracking-widest text-muted">8 airlines · 35 airports</p>
        <ul className="flex flex-wrap items-center justify-center gap-x-5 gap-y-3">
          {AIRLINES.map((a) => (
            <li key={a.code} className="flex items-center gap-2" title={a.name}>
              <AirlineLogo code={a.code} size={30} />
              <span className="text-xs font-medium text-navy/80">{a.name}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Decorative flight paths over the hero gradient (purely visual). */
export function HeroDecoration() {
  return (
    <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 1200 520" preserveAspectRatio="xMidYMid slice">
      <defs>
        <radialGradient id="hero-glow" cx="78%" cy="30%" r="45%">
          <stop offset="0%" stopColor="#0770E3" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#0770E3" stopOpacity="0" />
        </radialGradient>
        <pattern id="hero-dots" width="28" height="28" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.2" fill="#ffffff" fillOpacity="0.08" />
        </pattern>
      </defs>
      <rect width="1200" height="520" fill="url(#hero-dots)" />
      <rect width="1200" height="520" fill="url(#hero-glow)" />
      <g fill="none" stroke="#ffffff" strokeOpacity="0.22" strokeWidth="1.5" strokeDasharray="4 8">
        <path d="M640 430 C 760 200, 940 120, 1150 150" />
        <path d="M700 470 C 820 330, 990 300, 1180 320" />
        <path d="M560 380 C 700 120, 880 40, 1100 50" />
      </g>
      <g fill="#FEBB02">
        <circle cx="1150" cy="150" r="4" />
        <circle cx="1180" cy="320" r="4" />
        <circle cx="1100" cy="50" r="4" />
      </g>
      <path
        transform="translate(936 128) rotate(62) scale(1.4)"
        fill="#FF690F"
        d="M12 1.6c.9 0 1.5 1 1.5 2.3v5.2l7.6 4.5c.4.2.6.6.6 1v1.3l-8.2-2.5v4.6l2.2 1.7v1.6L12 20.3l-3.7 1v-1.6l2.2-1.7v-4.6l-8.2 2.5v-1.3c0-.4.2-.8.6-1l7.6-4.5V3.9c0-1.3.6-2.3 1.5-2.3z"
      />
    </svg>
  );
}
