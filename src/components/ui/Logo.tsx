import Link from "next/link";
import { Plane } from "lucide-react";

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-2" aria-label="SkyMate home">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-sky text-white shadow-soft">
        <Plane className="h-4.5 w-4.5 -rotate-45" strokeWidth={2.4} />
      </span>
      <span className={`text-lg font-bold tracking-tight ${light ? "text-white" : "text-navy"}`}>
        Sky<span className="text-sky">Mate</span>
      </span>
    </Link>
  );
}
