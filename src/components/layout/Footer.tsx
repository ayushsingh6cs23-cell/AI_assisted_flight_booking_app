import Link from "next/link";
import { Logo } from "@/components/ui/Logo";

const COLUMNS = [
  {
    title: "Explore",
    links: [
      { href: "/", label: "Search flights" },
      { href: "/track", label: "Track a flight" },
      { href: "/trips", label: "My trips" },
      { href: "/wallet", label: "Wallet" },
    ],
  },
  {
    title: "Project",
    links: [
      { href: "/about", label: "About SkyMate" },
      { href: "/about#architecture", label: "Architecture" },
      { href: "/profile", label: "Saved travellers" },
    ],
  },
];

export function Footer() {
  return (
    <footer className="no-print mt-20 bg-navy text-white/70">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <Logo light />
          <p className="mt-3 max-w-sm text-xs leading-relaxed">
            SkyMate is a college major project: an AI-assisted flight booking demo. Flights, prices and payments are simulated; no real money moves.
          </p>
        </div>
        {COLUMNS.map((c) => (
          <div key={c.title}>
            <p className="text-xs font-semibold uppercase tracking-widest text-white">{c.title}</p>
            <ul className="mt-3 space-y-2 text-sm">
              {c.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="rounded transition hover:text-sunshine focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sunshine">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-white/10">
        <p className="mx-auto max-w-7xl px-4 py-4 text-[11px] sm:px-6">© {new Date().getFullYear()} SkyMate · Made in India</p>
      </div>
    </footer>
  );
}
