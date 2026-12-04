import clsx from "clsx";
import type { LucideIcon } from "lucide-react";
import { getAirline } from "@/lib/data/airlines";

export function Skeleton({ className }: { className?: string }) {
  return <div className={clsx("skeleton", className)} aria-hidden />;
}

export function EmptyState({
  icon: Icon,
  title,
  children,
  action,
}: {
  icon: LucideIcon;
  title: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="card flex flex-col items-center px-6 py-14 text-center">
      <span className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-sky-50 text-sky">
        <Icon className="h-6 w-6" />
      </span>
      <h3 className="text-base font-semibold text-navy">{title}</h3>
      {children && <div className="mt-1.5 max-w-md text-sm text-muted">{children}</div>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/** Circular airline badge with initials in the airline's colour (no real logos). */
export function AirlineLogo({ code, size = 40 }: { code: string; size?: number }) {
  const a = getAirline(code);
  return (
    <span
      className="inline-grid shrink-0 place-items-center rounded-full font-bold ring-2 ring-white"
      style={{ width: size, height: size, background: a.color, color: a.textColor, fontSize: size * 0.32 }}
      title={a.name}
      aria-label={a.name}
    >
      {a.initials}
    </span>
  );
}

const BADGE_STYLES = {
  cheapest: "bg-sunshine text-navy",
  fastest: "bg-sky-50 text-sky",
  best: "bg-mint-50 text-mint",
} as const;

export function FlightBadgeChip({ kind }: { kind: keyof typeof BADGE_STYLES }) {
  return <span className={clsx("chip", BADGE_STYLES[kind])}>{kind[0].toUpperCase() + kind.slice(1)}</span>;
}
