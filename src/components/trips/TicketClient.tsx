"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import clsx from "clsx";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  Download,
  Gift,
  Loader2,
  LogIn,
  Navigation,
  RotateCcw,
  SearchX,
  Undo2,
  XCircle,
} from "lucide-react";
import type { BookingDTO } from "@/lib/bookings";
import { inr } from "@/lib/format";
import { EmptyState } from "@/components/ui/primitives";
import { useSession, WALLET_EVENT } from "@/components/providers/SessionProvider";
import { BoardingPass } from "./BoardingPass";
import { STATUS_CHIP } from "./TripsClient";

const TXN_STYLE = {
  DEBIT: { label: "Paid from wallet", icon: ArrowUpRight, cls: "text-coral", sign: "−" },
  CASHBACK: { label: "Cashback", icon: Gift, cls: "text-[#9a6a00]", sign: "+" },
  REFUND: { label: "Refund to wallet", icon: RotateCcw, cls: "text-sky", sign: "+" },
  CREDIT: { label: "Added money", icon: ArrowDownLeft, cls: "text-mint", sign: "+" },
  CASHBACK_REVERSAL: { label: "Cashback reversed", icon: Undo2, cls: "text-[#b49a55]", sign: "−" },
} as const;

export function TicketClient({ pnr, justBooked }: { pnr: string; justBooked: boolean }) {
  const { user, loading: sessionLoading } = useSession();
  const [b, setB] = useState<BookingDTO | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const load = useCallback(async () => {
    const r = await fetch(`/api/bookings/${pnr}`, { cache: "no-store" });
    const d = await r.json();
    if (!r.ok) setError(d.error ?? "Booking not found");
    else setB(d.booking);
  }, [pnr]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch when the session is known
    if (user) void load();
  }, [user, load]);

  async function cancel() {
    setCancelling(true);
    try {
      const r = await fetch(`/api/bookings/${pnr}/cancel`, { method: "POST" });
      const d = await r.json();
      if (!r.ok) return toast.error(d.error ?? "Couldn't cancel this booking");
      toast.success(`Booking cancelled. ${inr(d.refund)} refunded to your wallet`, {
        description: `${d.cashbackReversed ? `${inr(d.cashbackReversed)} cashback reversed · ` : ""}New balance ${inr(d.balance)}`,
      });
      window.dispatchEvent(new Event(WALLET_EVENT));
      setConfirmCancel(false);
      await load();
    } finally {
      setCancelling(false);
    }
  }

  if (!sessionLoading && !user) {
    return (
      <EmptyState icon={LogIn} title="Log in to view this ticket" action={<Link href={`/login?next=/trips/${pnr}`} className="btn-primary">Log in</Link>} />
    );
  }
  if (error) {
    return (
      <EmptyState icon={SearchX} title="We couldn't find that booking" action={<Link href="/trips" className="btn-primary">My trips</Link>}>
        {error}. Check the PNR and make sure you&apos;re logged in to the account that booked it.
      </EmptyState>
    );
  }
  if (!b) {
    return (
      <div className="space-y-4">
        <div className="skeleton h-10 w-64" />
        <div className="skeleton h-72" />
      </div>
    );
  }

  const chip = STATUS_CHIP[b.status];
  const cashbackEarned = b.transactions.reduce((a, t) => a + (t.type === "CASHBACK" ? t.amount : t.type === "CASHBACK_REVERSAL" ? -t.amount : 0), 0);

  return (
    <div>
      <Link href="/trips" className="no-print mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-sky hover:underline">
        <ArrowLeft className="h-4 w-4" /> My trips
      </Link>

      {justBooked && b.status === "UPCOMING" && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="no-print mb-5 flex items-center gap-3 rounded-2xl border border-mint/30 bg-mint-50 px-4 py-3 text-sm"
        >
          <CheckCircle2 className="h-5 w-5 shrink-0 text-mint" />
          <p>
            <b>You&apos;re booked!</b> Your boarding pass is below. We sent a copy to {b.contact.email}.
          </p>
        </motion.div>
      )}

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="mr-auto">
          <h1 className="flex items-center gap-3 text-2xl font-bold">
            {b.flight.from} → {b.flight.to}
            <span className={clsx("chip", chip.cls)}>{chip.label}</span>
          </h1>
          <p className="text-sm text-muted">
            PNR <b className="tracking-widest text-navy">{b.pnr}</b> · {b.passengers.length} traveller{b.passengers.length > 1 ? "s" : ""} · paid {inr(b.amount)}
          </p>
        </div>
        <div className="no-print flex flex-wrap gap-2">
          {b.status !== "CANCELLED" && (
            <button onClick={() => window.print()} className="btn-ghost">
              <Download className="h-4 w-4" /> Download
            </button>
          )}
          {b.status === "UPCOMING" && (
            <Link href={`/track?pnr=${b.pnr}`} className="btn-primary">
              <Navigation className="h-4 w-4" /> Track flight
            </Link>
          )}
          {b.canCancel && (
            <button onClick={() => setConfirmCancel(true)} className="btn-ghost border-coral/40 text-coral hover:bg-coral-50">
              <XCircle className="h-4 w-4" /> Cancel
            </button>
          )}
        </div>
      </div>

      <div className="space-y-5">
        {b.passengers.map((p, i) => (
          <BoardingPass key={i} b={b} p={p} seat={b.seats[i] ?? "—"} index={i} />
        ))}
      </div>

      {/* Wallet entries mapped to this booking */}
      <section className="card no-print mt-6 p-5">
        <h2 className="text-base font-bold">Payments for this booking</h2>
        <p className="mb-3 text-xs text-muted">Every wallet transaction linked to PNR {b.pnr}.</p>
        {b.transactions.length === 0 ? (
          <p className="text-sm text-muted">No wallet transactions recorded.</p>
        ) : (
          <ul className="divide-y divide-line">
            {b.transactions.map((t) => {
              const s = TXN_STYLE[t.type];
              const Icon = s.icon;
              return (
                <li key={t.id} className="flex items-center gap-3 py-3 text-sm">
                  <span className={clsx("grid h-9 w-9 place-items-center rounded-full bg-canvas", s.cls)}>
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{s.label}</p>
                    <p className="truncate text-xs text-muted">
                      {t.reference} · {new Date(t.createdAt.replace(" ", "T") + "Z").toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
                    </p>
                  </div>
                  <span className={clsx("font-bold", s.cls)}>
                    {s.sign}
                    {inr(t.amount)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
        <div className="mt-3 grid gap-2 rounded-xl bg-canvas p-3 text-xs sm:grid-cols-4">
          <span>Base {inr(b.fare.base)}</span>
          <span>Taxes {inr(b.fare.taxes)}</span>
          <span>Convenience {inr(b.fare.convenienceFee)}</span>
          <span className="font-bold">Total {inr(b.fare.total)}</span>
        </div>
      </section>

      <AnimatePresence>
        {confirmCancel && (
          <motion.div className="no-print fixed inset-0 z-[60] grid place-items-center p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <button className="absolute inset-0 bg-navy/50" aria-label="Close" onClick={() => !cancelling && setConfirmCancel(false)} />
            <motion.div
              role="alertdialog"
              aria-modal
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative w-full max-w-sm rounded-3xl bg-surface p-6 shadow-lift"
            >
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-coral-50 text-coral">
                <AlertTriangle className="h-6 w-6" />
              </span>
              <h2 className="mt-4 text-lg font-bold">Cancel PNR {b.pnr}?</h2>
              <p className="mt-1 text-sm text-muted">
                {b.flight.flightNumber} · {b.flight.from} → {b.flight.to}. The full {inr(b.amount)} goes back to your SkyMate wallet instantly{cashbackEarned > 0 ? `, and the ${inr(cashbackEarned)} cashback from this booking is reversed` : ""}.
              </p>
              <div className="mt-6 grid grid-cols-2 gap-2">
                <button onClick={() => setConfirmCancel(false)} disabled={cancelling} className="btn-ghost">Keep booking</button>
                <button onClick={cancel} disabled={cancelling} className="btn bg-coral text-white hover:bg-coral/90">
                  {cancelling && <Loader2 className="h-4 w-4 animate-spin" />} Cancel & refund
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
