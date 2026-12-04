import Link from "next/link";
import { Compass } from "lucide-react";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center px-4 py-24 text-center">
      <span className="grid h-14 w-14 place-items-center rounded-2xl bg-sky-50 text-sky">
        <Compass className="h-7 w-7" />
      </span>
      <p className="mt-5 text-xs font-semibold uppercase tracking-widest text-muted">404 · Off the flight path</p>
      <h1 className="mt-2 text-xl font-bold">We couldn&apos;t find that page</h1>
      <p className="mt-2 text-sm text-muted">The link may be old, or the flight has been re-routed. Ask SkyMate (bottom-right) or start a new search.</p>
      <div className="mt-6 flex gap-3">
        <Link href="/" className="btn-primary">
          Search flights
        </Link>
        <Link href="/trips" className="btn-ghost">
          My trips
        </Link>
      </div>
    </div>
  );
}
