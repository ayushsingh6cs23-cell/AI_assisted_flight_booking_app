import { Logo } from "@/components/ui/Logo";

export function Footer() {
  return (
    <footer className="mt-20 bg-navy text-white/70">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-center md:justify-between">
        <div>
          <Logo light />
          <p className="mt-3 max-w-sm text-xs leading-relaxed">
            SkyMate is a college major project: an AI-assisted flight booking demo. Flights, prices and payments are simulated.
          </p>
        </div>
        <p className="text-xs">© {new Date().getFullYear()} SkyMate · Made in India 🇮🇳</p>
      </div>
    </footer>
  );
}
