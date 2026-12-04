import clsx from "clsx";
import { CheckCircle2, Clock, DoorOpen, Hourglass, Plane, PlaneLanding, PlaneTakeoff, XCircle } from "lucide-react";
import type { FlightPhase } from "@/lib/tracking";

export type PillPhase = FlightPhase | "CANCELLED";

const STYLE: Record<PillPhase, { cls: string; icon: typeof Plane; label: string }> = {
  SCHEDULED: { cls: "bg-canvas text-navy ring-1 ring-line", icon: Clock, label: "Scheduled" },
  CHECKIN_OPEN: { cls: "bg-sky-50 text-sky", icon: DoorOpen, label: "Check-in open" },
  BOARDING: { cls: "bg-sunshine text-navy", icon: Hourglass, label: "Boarding" },
  DEPARTED: { cls: "bg-sky text-white", icon: PlaneTakeoff, label: "Departed" },
  IN_AIR: { cls: "bg-sky text-white", icon: Plane, label: "In air" },
  LAYOVER: { cls: "bg-sunset-50 text-sunset", icon: Hourglass, label: "Layover" },
  LANDED: { cls: "bg-mint-50 text-mint", icon: PlaneLanding, label: "Landed" },
  CANCELLED: { cls: "bg-coral-50 text-coral", icon: XCircle, label: "Cancelled" },
};

export function StatusPill({ phase, size = "md" }: { phase: PillPhase; size?: "sm" | "md" }) {
  const s = STYLE[phase];
  const Icon = s.icon;
  return (
    <span className={clsx("inline-flex items-center gap-1.5 rounded-full font-semibold", s.cls, size === "sm" ? "px-2 py-0.5 text-[11px]" : "px-3 py-1 text-xs")}>
      {phase === "IN_AIR" ? <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" /> : <Icon className={size === "sm" ? "h-3 w-3" : "h-3.5 w-3.5"} />}
      {s.label}
    </span>
  );
}

export function DelayChip({ delayMin, phase }: { delayMin: number; phase: PillPhase }) {
  if (phase === "CANCELLED") return null;
  if (!delayMin)
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-mint">
        <CheckCircle2 className="h-3 w-3" /> On time
      </span>
    );
  return <span className="text-[11px] font-semibold text-coral">Delayed {delayMin} min</span>;
}
