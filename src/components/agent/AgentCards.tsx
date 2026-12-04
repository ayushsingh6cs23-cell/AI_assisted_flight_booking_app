"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import clsx from "clsx";
import { toast } from "sonner";
import { ArrowRight, CheckCircle2, Loader2, Navigation, Plane, Radar, Ticket, Wallet, XCircle } from "lucide-react";
import type { AgentCard, ConfirmCancelCard, ConfirmPaymentCard, FlightsCard, TrackingCard, TripsCard, WalletCard, BookedCard } from "@/lib/agent/types";
import { getAirport, isDomestic } from "@/lib/data/airports";
import { durationLabel, inr, prettyDate } from "@/lib/format";
import { getFlightStatus } from "@/lib/tracking";
import { travellerFields } from "@/lib/validation";
import { AirlineLogo, FlightBadgeChip } from "@/components/ui/primitives";
import { StatusPill } from "@/components/track/StatusPill";
import { useSession, WALLET_EVENT } from "@/components/providers/SessionProvider";
import { markCard, pushAssistant, sendAgentMessage, updateAgentState } from "./agentStore";

type CardProps<T> = { card: T; msgId: string; index: number; done?: "paid" | "cancelled"; onAddMoney: (amount: number) => void };

export function AgentCardView(p: CardProps<AgentCard>) {
  switch (p.card.type) {
    case "flights":
      return <FlightsView card={p.card} />;
    case "confirm_payment":
      return <PaymentView {...(p as CardProps<ConfirmPaymentCard>)} />;
    case "wallet":
      return <WalletView card={p.card} />;
    case "trips":
      return <TripsView card={p.card} />;
    case "confirm_cancel":
      return <CancelView {...(p as CardProps<ConfirmCancelCard>)} />;
    case "tracking":
      return <TrackingView card={p.card} />;
    case "booked":
      return <BookedView card={p.card} />;
  }
}

const shell = "rounded-2xl border border-line bg-white p-3 shadow-soft";

function FlightsView({ card }: { card: FlightsCard }) {
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-2 px-1">
        <p className="truncate text-xs font-bold">{card.title}</p>
        <Link href={card.searchUrl} className="shrink-0 text-[11px] font-semibold text-sky hover:underline">
          All {card.totalMatches} →
        </Link>
      </div>
      {card.subtitle && <p className="-mt-1 px-1 text-[11px] text-muted">{card.subtitle}</p>}
      {card.options.map(({ flight: f, badges }, i) => (
        <div key={f.id} className={shell}>
          <div className="flex items-center gap-2">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-canvas text-[10px] font-bold text-muted">{i + 1}</span>
            <AirlineLogo code={f.airline} size={26} />
            <span className="min-w-0 flex-1 truncate text-[11px] text-muted">
              {f.airlineName} · {f.flightNumber}
            </span>
            {badges.slice(0, 2).map((b) => (
              <FlightBadgeChip key={b} kind={b} />
            ))}
          </div>
          <div className="mt-2 flex items-center gap-2">
            <div>
              <p className="text-base font-bold leading-none">{f.departTime}</p>
              <p className="text-[10px] text-muted">{f.from}</p>
            </div>
            <div className="flex-1 text-center text-[10px] text-muted">
              {durationLabel(f.durationMin)}
              <div className="my-0.5 h-px bg-line" />
              {f.stops ? `1 stop · ${f.via}` : "Non-stop"}
            </div>
            <div className="text-right">
              <p className="text-base font-bold leading-none">
                {f.arriveTime}
                {f.dayOffset > 0 && <sup className="text-[9px] text-coral">+{f.dayOffset}</sup>}
              </p>
              <p className="text-[10px] text-muted">{f.to}</p>
            </div>
          </div>
          <div className="mt-2.5 flex items-center justify-between border-t border-line pt-2">
            <div>
              <p className="text-base font-bold text-sunset">{inr(f.price)}</p>
              <p className="text-[10px] text-muted">{card.pax > 1 ? `per adult · ${f.seatsLeft} seats left` : `${f.seatsLeft} seats left`}</p>
            </div>
            <button onClick={() => void sendAgentMessage(`Book flight ${f.id} for ${card.pax > 1 ? "me and Priya" : "me"}`)} className="btn-cta h-8 px-3 text-xs">
              Select <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

function PaymentView({ card, msgId, index, done, onAddMoney }: CardProps<ConfirmPaymentCard>) {
  const { user } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const [paying, setPaying] = useState(false);
  const f = card.flight;
  // once paid, freeze the before/after figures shown at confirmation time
  const balance = done === "paid" ? card.balance : (user?.walletBalance ?? card.balance);
  const short = Math.max(0, card.fare.total - balance);

  async function pay() {
    setPaying(true);
    try {
      const tr = await fetch("/api/travellers", { cache: "no-store" }).then((r) => r.json());
      const saved = (tr.travellers ?? []) as Array<Parameters<typeof travellerFields>[0] & { id: string }>;
      const chosen = card.travellers.map((t) => saved.find((s) => s.id === t.id)).filter(Boolean) as typeof saved;
      if (chosen.length !== card.travellers.length) throw new Error("A saved traveller is missing. Please book from the form.");
      const fromA = getAirport(f.from);
      const toA = getAirport(f.to);
      const intl = !(fromA && toA && isDomestic(fromA) && isDomestic(toA));
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          flightId: f.id,
          passengers: chosen.map((t) => ({ passport: "", ...travellerFields(t, { includePassport: intl }) })),
          contact: { email: chosen[0].email, phone: chosen[0].phone },
          seats: card.seats,
          travellerIds: chosen.map((t) => t.id),
        }),
      });
      const data = await res.json();
      if (res.status === 402) {
        window.dispatchEvent(new Event(WALLET_EVENT));
        onAddMoney(data.shortfall);
        return toast.error(`You're ${inr(data.shortfall)} short. Add money to continue.`);
      }
      if (res.status === 422) {
        pushAssistant({ text: `Some details are missing for this booking (${Object.values(data.fieldErrors ?? {}).flatMap((x) => Object.values(x as object)).slice(0, 2).join("; ") || "check the form"}). Complete them on the booking form and pay there.`, error: true });
        return;
      }
      if (!res.ok) throw new Error(data.error ?? "Payment failed");
      markCard(msgId, index, "paid");
      window.dispatchEvent(new Event(WALLET_EVENT));
      updateAgentState({ lastPnr: data.pnr, draft: undefined });
      pushAssistant({
        text: `**Booked!** PNR **${data.pnr}**. ${inr(data.amount)} paid from your wallet and ${inr(data.cashback)} cashback added.`,
        cards: [{ type: "booked", pnr: data.pnr, route: `${f.from} → ${f.to}`, amount: data.amount, cashback: data.cashback }],
      });
      toast.success(`Booked! PNR ${data.pnr}`);
      if (pathname.startsWith("/book/")) router.push(`/trips/${data.pnr}?new=1`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Payment failed");
    } finally {
      setPaying(false);
    }
  }

  return (
    <div className={clsx(shell, "border-sky/30")}>
      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">Confirm payment</p>
      <div className="mt-1.5 flex items-center gap-2">
        <AirlineLogo code={f.airline} size={28} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold">
            {f.from} → {f.to} <span className="font-normal text-muted">· {f.flightNumber}</span>
          </p>
          <p className="text-[11px] text-muted">
            {prettyDate(f.date)} · {f.departTime}–{f.arriveTime} · {f.stops ? `1 stop` : "non-stop"}
          </p>
        </div>
      </div>
      <p className="mt-2 text-[11px] text-muted">
        {card.travellers.map((t) => t.name).join(", ")}
        {card.seats.length > 0 && ` · Seats ${card.seats.join(", ")}`}
      </p>
      <dl className="mt-2 space-y-1 rounded-xl bg-canvas p-2.5 text-xs">
        <Row k={`Fare × ${card.travellers.length}`} v={inr(card.fare.base)} />
        <Row k="Taxes & fees" v={inr(card.fare.taxes + card.fare.convenienceFee)} />
        <Row k="Total" v={inr(card.fare.total)} strong />
        <div className="my-1 h-px bg-line" />
        <Row k="Wallet" v={`${inr(balance)} → ${short ? "—" : inr(balance - card.fare.total)}`} />
        <Row k="Cashback (2%)" v={`+${inr(card.cashback)}`} accent />
      </dl>
      {done === "paid" ? (
        <p className="mt-2.5 flex items-center justify-center gap-1.5 rounded-xl bg-mint-50 py-2 text-xs font-semibold text-mint">
          <CheckCircle2 className="h-4 w-4" /> Paid
        </p>
      ) : short > 0 ? (
        <div className="mt-2.5 rounded-xl bg-coral-50 p-2.5 text-xs">
          <p className="font-semibold text-coral">You&apos;re {inr(short)} short</p>
          <button onClick={() => onAddMoney(short)} className="btn-primary mt-2 h-8 w-full text-xs">
            <Wallet className="h-3.5 w-3.5" /> Add {inr(short)}
          </button>
        </div>
      ) : (
        <div className="mt-2.5 flex gap-2">
          <Link href={card.bookUrl} className="btn-ghost h-9 flex-1 text-xs">
            Review form
          </Link>
          <button onClick={pay} disabled={paying} className="btn-cta h-9 flex-[1.4] text-xs">
            {paying ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Confirm & Pay {inr(card.fare.total)}
          </button>
        </div>
      )}
    </div>
  );
}

function Row({ k, v, strong, accent }: { k: string; v: string; strong?: boolean; accent?: boolean }) {
  return (
    <div className="flex justify-between gap-2">
      <dt className="text-muted">{k}</dt>
      <dd className={clsx(strong && "font-bold text-navy", accent && "font-semibold text-[#9a6b00]")}>{v}</dd>
    </div>
  );
}

const TXN_STYLE: Record<string, { label: string; cls: string; sign: string }> = {
  CREDIT: { label: "Added", cls: "text-mint", sign: "+" },
  DEBIT: { label: "Paid", cls: "text-coral", sign: "−" },
  REFUND: { label: "Refund", cls: "text-sky", sign: "+" },
  CASHBACK: { label: "Cashback", cls: "text-[#9a6b00]", sign: "+" },
  CASHBACK_REVERSAL: { label: "Cashback reversed", cls: "text-muted", sign: "−" },
};

function WalletView({ card }: { card: WalletCard }) {
  const { user } = useSession();
  return (
    <div className={shell}>
      <div className="rounded-xl bg-navy p-3 text-white">
        <p className="text-[10px] uppercase tracking-wider text-white/60">Wallet balance</p>
        <p className="text-2xl font-bold">{inr(user?.walletBalance ?? card.balance)}</p>
        <p className="text-[11px] text-sunshine">{inr(card.cashbackNet)} cashback earned</p>
      </div>
      <ul className="mt-2 divide-y divide-line text-xs">
        {card.transactions.map((t) => {
          const s = TXN_STYLE[t.type] ?? TXN_STYLE.CREDIT;
          return (
            <li key={t.id} className="flex items-center gap-2 py-1.5">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{s.label}</p>
                <p className="text-[10px] text-muted">
                  {new Date(t.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                  {t.route ? ` · ${t.route}` : t.method ? ` · ${t.method}` : ""}
                </p>
              </div>
              {t.pnr && (
                <Link href={`/trips/${t.pnr}`} className="chip bg-sky-50 text-sky hover:bg-sky hover:text-white">
                  {t.pnr}
                </Link>
              )}
              <span className={clsx("w-20 text-right font-bold", s.cls)}>
                {s.sign}
                {inr(t.amount)}
              </span>
            </li>
          );
        })}
      </ul>
      <Link href="/wallet" className="mt-1 block text-center text-[11px] font-semibold text-sky hover:underline">
        Open wallet
      </Link>
    </div>
  );
}

const TRIP_CHIP = { UPCOMING: "bg-mint-50 text-mint", COMPLETED: "bg-canvas text-muted", CANCELLED: "bg-coral-50 text-coral" };

function TripsView({ card }: { card: TripsCard }) {
  if (!card.trips.length) return null;
  return (
    <div className="space-y-1.5">
      {card.trips.map((t) => (
        <Link key={t.pnr} href={`/trips/${t.pnr}`} className={clsx(shell, "flex items-center gap-2.5 p-2.5 transition hover:border-sky/40")}>
          <AirlineLogo code={t.airline} size={26} />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold">
              {t.from} → {t.to}
            </p>
            <p className="truncate text-[10px] text-muted">
              {prettyDate(t.date)} · {t.departTime} · {t.flightNumber} · {t.pax} pax
            </p>
          </div>
          <div className="text-right">
            <span className={clsx("chip", TRIP_CHIP[t.status])}>{t.status === "UPCOMING" ? "Upcoming" : t.status === "COMPLETED" ? "Completed" : "Cancelled"}</span>
            <p className="mt-0.5 text-[10px] font-bold tracking-widest">{t.pnr}</p>
          </div>
        </Link>
      ))}
    </div>
  );
}

function CancelView({ card, msgId, index, done }: CardProps<ConfirmCancelCard>) {
  const [busy, setBusy] = useState(false);
  const f = card.flight;
  async function confirm() {
    setBusy(true);
    try {
      const res = await fetch(`/api/bookings/${card.pnr}/cancel`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Couldn't cancel");
      markCard(msgId, index, "cancelled");
      window.dispatchEvent(new Event(WALLET_EVENT));
      updateAgentState({ lastPnr: card.pnr });
      pushAssistant({
        text: `PNR **${card.pnr}** is cancelled. **${inr(data.refund)}** was refunded to your wallet${data.cashbackReversed ? ` and the ${inr(data.cashbackReversed)} cashback was reversed` : ""}. New balance: **${inr(data.balance)}**.`,
      });
      toast.success(`Cancelled ${card.pnr}: ${inr(data.refund)} refunded`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't cancel");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className={clsx(shell, "border-coral/30")}>
      <p className="text-[10px] font-semibold uppercase tracking-wider text-coral">Cancel booking</p>
      <p className="mt-1 text-sm font-bold">
        {f.from} → {f.to} <span className="font-normal text-muted">· PNR {card.pnr}</span>
      </p>
      <p className="text-[11px] text-muted">
        {prettyDate(f.date)} · {f.departTime} · {f.flightNumber}
      </p>
      <dl className="mt-2 space-y-1 rounded-xl bg-canvas p-2.5 text-xs">
        <Row k="Refund to wallet" v={`+${inr(card.refund)}`} strong />
        {card.cashbackReversal > 0 && <Row k="Cashback reversed" v={`−${inr(card.cashbackReversal)}`} />}
      </dl>
      {done === "cancelled" ? (
        <p className="mt-2.5 flex items-center justify-center gap-1.5 rounded-xl bg-canvas py-2 text-xs font-semibold text-muted">
          <XCircle className="h-4 w-4" /> Cancelled
        </p>
      ) : (
        <div className="mt-2.5 flex gap-2">
          <button onClick={() => pushAssistant({ text: `Okay, PNR ${card.pnr} stays booked.` })} className="btn-ghost h-9 flex-1 text-xs">
            Keep it
          </button>
          <button onClick={confirm} disabled={busy} className="btn h-9 flex-[1.4] bg-coral text-xs text-white hover:opacity-90">
            {busy && <Loader2 className="h-4 w-4 animate-spin" />} Confirm cancellation
          </button>
        </div>
      )}
    </div>
  );
}

function TrackingView({ card }: { card: TrackingCard }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- client clock starts after hydration
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(t);
  }, []);
  const f = card.flight;
  const s = now ? getFlightStatus(f, now) : null;
  return (
    <div className={shell}>
      <div className="flex items-center gap-2">
        <AirlineLogo code={f.airline} size={26} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold">
            {f.flightNumber} <span className="font-normal text-muted">· {f.from} → {f.to}</span>
          </p>
          {card.pnr && <p className="text-[10px] text-muted">PNR {card.pnr}</p>}
        </div>
        {s && <StatusPill phase={card.cancelled ? "CANCELLED" : s.phase} size="sm" />}
      </div>
      {s && !card.cancelled && (
        <>
          <div className="relative mt-3 h-2 rounded-full bg-canvas ring-1 ring-line">
            <div className="h-full rounded-full bg-sky transition-[width] duration-1000" style={{ width: `${s.progress * 100}%` }} />
            <Plane className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rotate-45 text-sunset" style={{ left: `${Math.min(96, Math.max(4, s.progress * 100))}%` }} />
          </div>
          <div className="mt-1.5 flex justify-between text-[11px]">
            <span className="text-muted">{s.detail}</span>
            <span className={clsx("font-semibold", s.delayMin ? "text-coral" : "text-mint")}>
              ETA {new Date(s.estimatedArrival).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false })}
              {s.delayMin ? ` (+${s.delayMin}m)` : ""}
            </span>
          </div>
        </>
      )}
      {!card.cancelled && (
        <Link href={card.url} className="btn-primary mt-2.5 h-8 w-full text-xs">
          <Radar className="h-3.5 w-3.5" /> Open live map
        </Link>
      )}
    </div>
  );
}

function BookedView({ card }: { card: BookedCard }) {
  return (
    <div className={clsx(shell, "border-mint/40 bg-mint-50/50")}>
      <p className="flex items-center gap-1.5 text-sm font-bold text-mint">
        <CheckCircle2 className="h-4 w-4" /> {card.route} confirmed
      </p>
      <p className="mt-0.5 text-[11px] text-muted">
        PNR <b className="tracking-widest text-navy">{card.pnr}</b> · {inr(card.amount)} paid · +{inr(card.cashback)} cashback
      </p>
      <div className="mt-2.5 flex gap-2">
        <Link href={`/trips/${card.pnr}`} className="btn-primary h-8 flex-1 text-xs">
          <Ticket className="h-3.5 w-3.5" /> View ticket
        </Link>
        <Link href={`/track?pnr=${card.pnr}`} className="btn-ghost h-8 flex-1 text-xs">
          <Navigation className="h-3.5 w-3.5" /> Track
        </Link>
      </div>
    </div>
  );
}
