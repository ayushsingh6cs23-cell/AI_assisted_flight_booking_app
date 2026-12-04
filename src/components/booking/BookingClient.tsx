"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowLeft,
  Armchair,
  CheckCircle2,
  Loader2,
  Mail,
  Phone,
  Plane,
  ShieldCheck,
  Sparkles,
  Square,
  Wallet,
  Wand2,
} from "lucide-react";
import type { Flight } from "@/lib/flights";
import { getAirport } from "@/lib/data/airports";
import { cabinLabel, durationLabel, inr, prettyDate } from "@/lib/format";
import { buildSearchUrl } from "@/lib/urls";
import { cashbackFor, fareBreakdown } from "@/lib/pricing";
import { seatType } from "@/lib/seats";
import {
  emptyPassenger,
  validateContact,
  validatePassenger,
  type ContactField,
  type ContactInput,
  type PassengerField,
  type PassengerInput,
} from "@/lib/validation";
import {
  contactFieldId,
  fillBookingForm,
  passengerFieldId,
  registerBookingForm,
  travellerToFields,
  useAutofillStore,
  type SavedTraveller,
} from "@/lib/autofill";
import { AirlineLogo } from "@/components/ui/primitives";
import { useSession, WALLET_EVENT } from "@/components/providers/SessionProvider";
import { AddMoneyDialog } from "@/components/wallet/AddMoneyDialog";
import { SeatMap } from "./SeatMap";

type Props = {
  flight: Flight;
  pax: number;
  international: boolean;
  travellers: SavedTraveller[];
  autofillIds: string[];
};

export function BookingClient({ flight, pax, international, travellers, autofillIds }: Props) {
  const router = useRouter();
  const { user, refresh } = useSession();
  const { filling, activeKey, cancel } = useAutofillStore();

  const [passengers, setPassengers] = useState<PassengerInput[]>(() => Array.from({ length: pax }, emptyPassenger));
  const [travellerIds, setTravellerIds] = useState<Array<string | null>>(() => Array(pax).fill(null));
  const [contact, setContact] = useState<ContactInput>({ email: "", phone: "" });
  const [seats, setSeats] = useState<string[]>([]);
  const [taken, setTaken] = useState<Set<string> | null>(null);
  const [touched, setTouched] = useState<Set<string>>(new Set());
  const [submitted, setSubmitted] = useState(false);
  const [paying, setPaying] = useState(false);
  const [addMoney, setAddMoney] = useState(false);
  const [success, setSuccess] = useState<{ pnr: string; cashback: number; amount: number; seats: string[] } | null>(null);
  const [pick, setPick] = useState<string[]>(() => Array.from({ length: pax }, (_, i) => travellers[i]?.id ?? travellers[0]?.id ?? ""));

  const from = getAirport(flight.from)!;
  const to = getAirport(flight.to)!;
  const fare = fareBreakdown(flight.price, pax);
  const cashback = cashbackFor(fare.total);
  const balance = user?.walletBalance ?? 0;
  const shortfall = Math.max(0, fare.total - balance);

  // ---------- autofill adapter ----------
  const setPassengerField = useCallback((i: number, f: PassengerField, v: string) => {
    setPassengers((list) => list.map((p, idx) => (idx === i ? { ...p, [f]: f === "passport" ? v.toUpperCase() : v } : p)));
  }, []);
  const setContactField = useCallback((f: ContactField, v: string) => setContact((c) => ({ ...c, [f]: v })), []);

  useEffect(() => {
    return registerBookingForm({
      passengerCount: () => pax,
      setPassengerField,
      setContactField,
      setTravellerId: (i, id) => setTravellerIds((ids) => ids.map((x, idx) => (idx === i ? id : x))),
      hasField: (f) => f !== "passport" || international,
    });
  }, [pax, international, setPassengerField, setContactField]);

  const fillOne = useCallback(
    (i: number, t: SavedTraveller, withContact: boolean) =>
      fillBookingForm({
        travellerIndex: i,
        travellerId: t.id,
        fields: travellerToFields(t, { includePassport: international }),
        contact: withContact ? { email: t.email, phone: t.phone } : undefined,
      }),
    [international]
  );

  // ?autofill=<travellerId>[,<travellerId>] → type the form on load (used by the AI agent)
  const autoRan = useRef(false);
  useEffect(() => {
    if (!autofillIds.length || autoRan.current) return;
    const timer = setTimeout(() => {
      autoRan.current = true;
      const list = autofillIds.map((id) => travellers.find((t) => t.id === id)).filter(Boolean) as SavedTraveller[];
      if (!list.length) return void toast.error("Couldn't find that saved traveller to autofill");
      toast.message("SkyMate is filling in your details…", { icon: <Sparkles className="h-4 w-4 text-sky" /> });
      list.slice(0, pax).forEach((t, i) => void fillOne(i, t, i === 0));
    }, 600);
    return () => clearTimeout(timer);
  }, [autofillIds, travellers, pax, fillOne]);

  // ---------- seats ----------
  const loadSeats = useCallback(async () => {
    const r = await fetch(`/api/flights/${flight.id}/seats`, { cache: "no-store" });
    if (r.ok) setTaken(new Set((await r.json()).taken as string[]));
  }, [flight.id]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on mount
    void loadSeats();
  }, [loadSeats]);

  // ---------- validation ----------
  const paxErrors = useMemo(() => passengers.map((p) => validatePassenger(p, { international })), [passengers, international]);
  const contactErrors = useMemo(() => validateContact(contact), [contact]);
  const hasErrors = paxErrors.some((e) => Object.keys(e).length) || Object.keys(contactErrors).length > 0;
  const showErr = (key: string) => submitted || touched.has(key);
  const touch = (key: string) => setTouched((t) => (t.has(key) ? t : new Set(t).add(key)));

  function scrollToFirstError() {
    for (let i = 0; i < passengers.length; i++) {
      const f = Object.keys(paxErrors[i])[0] as PassengerField | undefined;
      if (f) return document.getElementById(passengerFieldId(i, f))?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    const c = Object.keys(contactErrors)[0] as ContactField | undefined;
    if (c) document.getElementById(contactFieldId(c))?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  // ---------- pay ----------
  async function pay() {
    setSubmitted(true);
    if (filling) return toast.message("Hang on, still filling in details…");
    if (hasErrors) {
      toast.error("Please fix the highlighted details");
      return scrollToFirstError();
    }
    if (shortfall > 0) {
      setAddMoney(true);
      return toast.error(`Add ${inr(shortfall)} to your wallet to complete this booking`);
    }
    setPaying(true);
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ flightId: flight.id, passengers, contact, seats, travellerIds }),
      });
      const data = await res.json();
      if (res.status === 402) {
        await refresh();
        setAddMoney(true);
        return toast.error(`Insufficient balance: add ${inr(data.shortfall)} to continue`);
      }
      if (res.status === 409 && data.seatTaken) {
        setSeats((s) => s.filter((x) => x !== data.seatTaken));
        void loadSeats();
        return toast.error(data.error);
      }
      if (!res.ok) return toast.error(data.error ?? "Booking failed");
      setSuccess({ pnr: data.pnr, cashback: data.cashback, amount: data.amount, seats: data.seats });
      window.dispatchEvent(new Event(WALLET_EVENT));
      setTimeout(() => router.push(`/trips/${data.pnr}?new=1`), 2800);
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setPaying(false);
    }
  }

  // ---------- render helpers ----------
  const glow = (key: string) =>
    activeKey === key ? "border-sky! ring-4 ring-sky/25 bg-sky-50/70 shadow-[0_0_18px_rgba(7,112,227,0.35)]" : "";

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <Link
        href={buildSearchUrl({ from: flight.from, to: flight.to, date: flight.date, pax, cabin: flight.cabin })}
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-sky hover:underline"
      >
        <ArrowLeft className="h-4 w-4" /> Back to results
      </Link>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-5">
          {/* Flight summary */}
          <section className="card overflow-hidden">
            <div className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-4">
              <AirlineLogo code={flight.airline} size={40} />
              <div>
                <p className="font-semibold">{flight.airlineName} · {flight.flightNumber}</p>
                <p className="text-xs text-muted">{flight.aircraft} · {cabinLabel(flight.cabin)}</p>
              </div>
              <span className={clsx("chip ml-auto", flight.refundable ? "bg-mint-50 text-mint" : "bg-sunshine-50 text-navy")}>
                {flight.refundable ? "Refundable" : "Partially refundable"}
              </span>
            </div>
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4 px-5 py-5">
              <div>
                <p className="text-3xl font-bold">{flight.from}</p>
                <p className="text-sm font-semibold">{flight.departTime}</p>
                <p className="text-xs text-muted">{from.city} · {prettyDate(flight.date)}</p>
              </div>
              <div className="text-center">
                <p className="text-[11px] text-muted">{durationLabel(flight.durationMin)}</p>
                <div className="relative my-1 h-px w-24 bg-line sm:w-40">
                  <Plane className="absolute left-1/2 top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rotate-45 bg-surface text-sky" />
                </div>
                <p className={clsx("text-[11px] font-semibold", flight.stops ? "text-sunset" : "text-mint")}>
                  {flight.stops ? `1 stop · ${flight.via}` : "Non-stop"}
                </p>
              </div>
              <div className="text-right">
                <p className="text-3xl font-bold">{flight.to}</p>
                <p className="text-sm font-semibold">
                  {flight.arriveTime}
                  {flight.dayOffset ? <sup className="text-coral"> +{flight.dayOffset}</sup> : null}
                </p>
                <p className="text-xs text-muted">{to.city}</p>
              </div>
            </div>
          </section>

          {/* Travellers */}
          <section className="card p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold">Traveller details</h2>
                <p className="text-xs text-muted">Names must match government ID{international ? " / passport" : ""}.</p>
              </div>
              {travellers.length > 0 && (
                <button
                  type="button"
                  disabled={filling}
                  onClick={() => {
                    for (let i = 0; i < pax; i++) {
                      const t = travellers.find((x) => x.id === pick[i]) ?? travellers[i] ?? travellers[0];
                      void fillOne(i, t, i === 0);
                    }
                  }}
                  className="btn-primary"
                >
                  <Wand2 className="h-4 w-4" /> Autofill from profile
                </button>
              )}
            </div>

            <AnimatePresence>
              {filling && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="sticky top-20 z-20 mb-4 flex items-center gap-3 rounded-xl border border-sky/30 bg-sky-50 px-4 py-2.5 text-sm text-sky shadow-soft"
                >
                  <Sparkles className="h-4 w-4 animate-pulse" />
                  <span className="flex-1 font-medium">SkyMate is filling in the form…</span>
                  <button onClick={cancel} className="flex items-center gap-1 text-xs font-semibold hover:underline">
                    <Square className="h-3 w-3" /> Stop
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="space-y-5">
              {passengers.map((p, i) => (
                <div key={i} className="rounded-2xl border border-line p-4">
                  <div className="mb-4 flex flex-wrap items-center gap-2">
                    <span className="grid h-8 w-8 place-items-center rounded-full bg-navy text-xs font-bold text-white">{i + 1}</span>
                    <span className="text-sm font-semibold">Traveller {i + 1} · Adult</span>
                    {travellerIds[i] && <span className="chip bg-mint-50 text-mint">From saved profile</span>}
                    {travellers.length > 0 && (
                      <div className="ml-auto flex items-center gap-2">
                        <select
                          aria-label={`Saved traveller for traveller ${i + 1}`}
                          value={pick[i]}
                          onChange={(e) => setPick((arr) => arr.map((x, idx) => (idx === i ? e.target.value : x)))}
                          className="h-9 rounded-lg border border-line bg-surface px-2 text-xs font-medium outline-none focus:border-sky"
                        >
                          {travellers.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.firstName} {t.lastName !== "-" ? t.lastName : ""}{t.isPrimary ? " (you)" : ""}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={filling}
                          onClick={() => {
                            const t = travellers.find((x) => x.id === pick[i]);
                            if (t) void fillOne(i, t, i === 0 && !contact.email && !contact.phone);
                          }}
                          className="btn-ghost h-9 px-3 text-xs"
                        >
                          <Sparkles className="h-3.5 w-3.5 text-sky" /> Autofill
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="First name" id={passengerFieldId(i, "firstName")} error={showErr(`p${i}.firstName`) ? paxErrors[i].firstName : undefined}>
                      <input
                        id={passengerFieldId(i, "firstName")}
                        className={clsx("input", glow(`p${i}.firstName`), showErr(`p${i}.firstName`) && paxErrors[i].firstName && "border-coral")}
                        value={p.firstName}
                        onChange={(e) => setPassengerField(i, "firstName", e.target.value)}
                        onBlur={() => touch(`p${i}.firstName`)}
                        placeholder="As on ID"
                        autoComplete="off"
                      />
                    </Field>
                    <Field label="Last name" id={passengerFieldId(i, "lastName")} error={showErr(`p${i}.lastName`) ? paxErrors[i].lastName : undefined}>
                      <input
                        id={passengerFieldId(i, "lastName")}
                        className={clsx("input", glow(`p${i}.lastName`), showErr(`p${i}.lastName`) && paxErrors[i].lastName && "border-coral")}
                        value={p.lastName}
                        onChange={(e) => setPassengerField(i, "lastName", e.target.value)}
                        onBlur={() => touch(`p${i}.lastName`)}
                        placeholder="Surname"
                        autoComplete="off"
                      />
                    </Field>
                    <Field label="Date of birth" id={passengerFieldId(i, "dob")} error={showErr(`p${i}.dob`) ? paxErrors[i].dob : undefined}>
                      <input
                        id={passengerFieldId(i, "dob")}
                        type="date"
                        max={new Date().toISOString().slice(0, 10)}
                        className={clsx("input", glow(`p${i}.dob`), showErr(`p${i}.dob`) && paxErrors[i].dob && "border-coral")}
                        value={p.dob}
                        onChange={(e) => setPassengerField(i, "dob", e.target.value)}
                        onBlur={() => touch(`p${i}.dob`)}
                      />
                    </Field>
                    <Field label="Gender" id={passengerFieldId(i, "gender")} error={showErr(`p${i}.gender`) ? paxErrors[i].gender : undefined}>
                      <select
                        id={passengerFieldId(i, "gender")}
                        className={clsx("input", glow(`p${i}.gender`), showErr(`p${i}.gender`) && paxErrors[i].gender && "border-coral")}
                        value={p.gender}
                        onChange={(e) => setPassengerField(i, "gender", e.target.value)}
                        onBlur={() => touch(`p${i}.gender`)}
                      >
                        <option value="">Select</option>
                        <option value="MALE">Male</option>
                        <option value="FEMALE">Female</option>
                        <option value="OTHER">Other</option>
                      </select>
                    </Field>
                    <Field label="Email" id={passengerFieldId(i, "email")} error={showErr(`p${i}.email`) ? paxErrors[i].email : undefined}>
                      <input
                        id={passengerFieldId(i, "email")}
                        type="email"
                        className={clsx("input", glow(`p${i}.email`), showErr(`p${i}.email`) && paxErrors[i].email && "border-coral")}
                        value={p.email}
                        onChange={(e) => setPassengerField(i, "email", e.target.value)}
                        onBlur={() => touch(`p${i}.email`)}
                        placeholder="name@example.com"
                        autoComplete="off"
                      />
                    </Field>
                    <Field label="Mobile" id={passengerFieldId(i, "phone")} error={showErr(`p${i}.phone`) ? paxErrors[i].phone : undefined}>
                      <div className="relative">
                        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted">+91</span>
                        <input
                          id={passengerFieldId(i, "phone")}
                          inputMode="tel"
                          className={clsx("input pl-12", glow(`p${i}.phone`), showErr(`p${i}.phone`) && paxErrors[i].phone && "border-coral")}
                          value={p.phone}
                          onChange={(e) => setPassengerField(i, "phone", e.target.value)}
                          onBlur={() => touch(`p${i}.phone`)}
                          placeholder="98765 43210"
                          autoComplete="off"
                        />
                      </div>
                    </Field>
                    {international && (
                      <Field label="Passport number" id={passengerFieldId(i, "passport")} error={showErr(`p${i}.passport`) ? paxErrors[i].passport : undefined}>
                        <input
                          id={passengerFieldId(i, "passport")}
                          className={clsx("input uppercase", glow(`p${i}.passport`), showErr(`p${i}.passport`) && paxErrors[i].passport && "border-coral")}
                          value={p.passport}
                          onChange={(e) => setPassengerField(i, "passport", e.target.value)}
                          onBlur={() => touch(`p${i}.passport`)}
                          placeholder="P1234567"
                          autoComplete="off"
                        />
                      </Field>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Contact */}
          <section className="card p-5">
            <h2 className="text-base font-bold">Contact details</h2>
            <p className="mb-4 text-xs text-muted">Your e-ticket and flight updates go here.</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Email" id={contactFieldId("email")} error={showErr("c.email") ? contactErrors.email : undefined}>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                  <input
                    id={contactFieldId("email")}
                    type="email"
                    className={clsx("input pl-9", glow("c.email"), showErr("c.email") && contactErrors.email && "border-coral")}
                    value={contact.email}
                    onChange={(e) => setContactField("email", e.target.value)}
                    onBlur={() => touch("c.email")}
                    placeholder="name@example.com"
                  />
                </div>
              </Field>
              <Field label="Mobile" id={contactFieldId("phone")} error={showErr("c.phone") ? contactErrors.phone : undefined}>
                <div className="relative">
                  <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                  <input
                    id={contactFieldId("phone")}
                    inputMode="tel"
                    className={clsx("input pl-9", glow("c.phone"), showErr("c.phone") && contactErrors.phone && "border-coral")}
                    value={contact.phone}
                    onChange={(e) => setContactField("phone", e.target.value)}
                    onBlur={() => touch("c.phone")}
                    placeholder="98765 43210"
                  />
                </div>
              </Field>
            </div>
          </section>

          {/* Seats */}
          <section className="card p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-2 text-base font-bold"><Armchair className="h-4.5 w-4.5 text-sky" /> Choose seats</h2>
                <p className="text-xs text-muted">
                  Pick {pax} seat{pax > 1 ? "s" : ""} for free, or skip and we&apos;ll seat you together.
                </p>
              </div>
              <span className="chip bg-canvas text-navy">{seats.length}/{pax} selected</span>
            </div>
            {taken ? (
              <SeatMap taken={taken} selected={seats} max={pax} onChange={setSeats} />
            ) : (
              <div className="skeleton mx-auto h-96 w-72" />
            )}
          </section>
        </div>

        {/* Summary */}
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="card p-5">
            <h2 className="text-base font-bold">Price summary</h2>
            <dl className="mt-4 space-y-2.5 text-sm">
              <Row label={`Base fare (${inr(flight.price)} × ${pax})`} value={inr(fare.base)} />
              <Row label="Taxes & airport fees (12%)" value={inr(fare.taxes)} />
              <Row label={`Convenience fee (₹199 × ${pax})`} value={inr(fare.convenienceFee)} />
              <div className="border-t border-dashed border-line pt-3">
                <Row label={<span className="font-bold text-navy">Total</span>} value={<span className="text-xl font-bold text-sunset">{inr(fare.total)}</span>} />
              </div>
            </dl>

            <div className="mt-4 rounded-xl bg-canvas p-3 text-xs">
              <p className="mb-1.5 font-semibold text-navy">Seats</p>
              {seats.length ? (
                <div className="flex flex-wrap gap-1.5">
                  {seats.map((s, i) => (
                    <span key={s} className="chip bg-sunset-50 text-sunset">
                      {passengers[i]?.firstName || `Traveller ${i + 1}`}: {s} · {seatType(s)}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-muted">Auto-assigned together at checkout</p>
              )}
            </div>

            <div className="mt-3 flex items-center gap-2 rounded-xl bg-sunshine-50 px-3 py-2 text-xs text-navy">
              <Sparkles className="h-4 w-4 text-sunset" /> Earn <b>{inr(cashback)}</b> wallet cashback (2%)
            </div>

            <div className="mt-4 flex items-center justify-between rounded-xl border border-line px-3 py-2.5 text-sm">
              <span className="flex items-center gap-2 text-muted"><Wallet className="h-4 w-4 text-sunset" /> Wallet balance</span>
              <span className={clsx("font-bold", shortfall ? "text-coral" : "text-navy")}>{inr(balance)}</span>
            </div>

            {shortfall > 0 && (
              <div className="mt-3 rounded-xl border border-coral/30 bg-coral-50 p-3 text-xs text-coral">
                <p className="flex items-center gap-1.5 font-semibold"><AlertTriangle className="h-4 w-4" /> You&apos;re {inr(shortfall)} short</p>
                <button onClick={() => setAddMoney(true)} className="btn-ghost mt-2 h-9 w-full text-xs text-navy">
                  Add {inr(Math.ceil(shortfall / 100) * 100)} to wallet
                </button>
              </div>
            )}

            <button onClick={pay} disabled={paying || !!success} className="btn-cta mt-4 h-13 w-full text-base">
              {paying ? <Loader2 className="h-5 w-5 animate-spin" /> : <Wallet className="h-5 w-5" />}
              {paying ? "Processing…" : `Pay ${inr(fare.total)} from Wallet`}
            </button>
            <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-muted">
              <ShieldCheck className="h-3.5 w-3.5 text-mint" /> Instant confirmation · full refund to wallet on cancel
            </p>
          </div>
        </aside>
      </div>

      <AddMoneyDialog key={shortfall} open={addMoney} onClose={() => setAddMoney(false)} suggested={shortfall || undefined} />

      <AnimatePresence>{success && <SuccessOverlay {...success} />}</AnimatePresence>
    </div>
  );
}

function Field({ label, id, error, children }: { label: string; id: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="[&_.input]:transition-all [&_.input]:duration-500">
      <label className="label" htmlFor={id}>{label}</label>
      {children}
      {error && (
        <p className="mt-1 flex items-center gap-1 text-[11px] font-medium text-coral" role="alert">
          <AlertTriangle className="h-3 w-3" /> {error}
        </p>
      )}
    </div>
  );
}

function Row({ label, value }: { label: React.ReactNode; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-muted">{label}</dt>
      <dd className="font-semibold">{value}</dd>
    </div>
  );
}

function SuccessOverlay({ pnr, cashback, amount, seats }: { pnr: string; cashback: number; amount: number; seats: string[] }) {
  return (
    <motion.div className="fixed inset-0 z-[70] grid place-items-center bg-navy/80 p-4 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div
        initial={{ scale: 0.85, y: 20, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        transition={{ type: "spring", stiffness: 220, damping: 18 }}
        className="w-full max-w-sm rounded-3xl bg-surface p-8 text-center shadow-lift"
      >
        <div className="relative mx-auto h-20 w-20">
          <motion.span
            className="absolute inset-0 rounded-full bg-mint/20"
            initial={{ scale: 0.6, opacity: 1 }}
            animate={{ scale: 1.6, opacity: 0 }}
            transition={{ duration: 1.2, repeat: Infinity }}
          />
          <motion.div initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} transition={{ delay: 0.15, type: "spring", stiffness: 260, damping: 14 }}>
            <CheckCircle2 className="h-20 w-20 text-mint" strokeWidth={1.8} />
          </motion.div>
        </div>
        <h2 className="mt-5 text-xl font-bold">Booking confirmed!</h2>
        <p className="mt-1 text-sm text-muted">{inr(amount)} paid from your wallet</p>
        <div className="mt-5 rounded-2xl bg-canvas py-4">
          <p className="text-[11px] uppercase tracking-widest text-muted">PNR</p>
          <p className="text-3xl font-bold tracking-[0.3em] text-navy">{pnr}</p>
          <p className="mt-1 text-xs text-muted">Seat{seats.length > 1 ? "s" : ""} {seats.join(", ")}</p>
        </div>
        <p className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-sunshine px-3 py-1 text-xs font-bold text-navy">
          <Sparkles className="h-3.5 w-3.5" /> {inr(cashback)} cashback added
        </p>
        <p className="mt-5 flex items-center justify-center gap-2 text-xs text-muted">
          <Loader2 className="h-3.5 w-3.5 animate-spin" /> Opening your boarding pass…
        </p>
      </motion.div>
    </motion.div>
  );
}

