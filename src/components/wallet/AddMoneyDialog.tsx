"use client";

import { useEffect, useState } from "react";
import clsx from "clsx";
import QRCode from "qrcode";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import { CreditCard, Landmark, Loader2, Lock, ShieldCheck, Smartphone, Wallet, X } from "lucide-react";
import { inr } from "@/lib/format";
import { useSession, WALLET_EVENT } from "@/components/providers/SessionProvider";

type Method = "UPI" | "CARD" | "NETBANKING";
const MAX = 100000;

const formatCard = (v: string) => v.replace(/\D/g, "").slice(0, 16).replace(/(\d{4})(?=\d)/g, "$1 ");
const formatExpiry = (v: string) => {
  const d = v.replace(/\D/g, "").slice(0, 4);
  return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
};
function cardBrand(num: string) {
  const d = num.replace(/\D/g, "");
  if (/^4/.test(d)) return "VISA";
  if (/^(5[1-5]|2[2-7])/.test(d)) return "Mastercard";
  if (/^(60|65|81|82|508)/.test(d)) return "RuPay";
  if (/^3[47]/.test(d)) return "Amex";
  return "";
}
function expiryError(v: string) {
  const m = /^(\d{2})\/(\d{2})$/.exec(v);
  if (!m) return "Use MM/YY";
  const mm = Number(m[1]);
  const yy = 2000 + Number(m[2]);
  if (mm < 1 || mm > 12) return "Invalid month";
  const now = new Date();
  if (yy < now.getFullYear() || (yy === now.getFullYear() && mm < now.getMonth() + 1)) return "Card has expired";
  return null;
}

/**
 * Mock payment gateway for wallet top-ups (UPI / card / net banking).
 * The server creates the CREDIT transaction; this only simulates the gateway UX.
 * Reused by /wallet (button + quick chips) and the booking shortfall box.
 */
export function AddMoneyDialog({
  open,
  onClose,
  suggested,
  initialAmount,
  onSuccess,
}: {
  open: boolean;
  onClose: () => void;
  /** shortfall to cover; shown as the first preset ("needed") */
  suggested?: number;
  /** pre-selected amount (quick chips) */
  initialAmount?: number;
  onSuccess?: (balance: number) => void;
}) {
  const { user } = useSession();
  const presets = [
    ...new Set([suggested ? Math.min(MAX, Math.ceil(suggested / 100) * 100) : null, 500, 1000, 2000, 5000].filter(Boolean) as number[]),
  ].slice(0, 4);
  const [amount, setAmount] = useState<string>(String(initialAmount ?? presets[0] ?? 2000));
  const [method, setMethod] = useState<Method>("UPI");
  const [upi, setUpi] = useState(user ? `${user.name.split(" ")[0].toLowerCase()}@okaxis` : "");
  const [card, setCard] = useState({ number: "4242 4242 4242 4242", name: user?.name ?? "", expiry: "12/29", cvv: "" });
  const [bank, setBank] = useState("HDFC Bank");
  const [stage, setStage] = useState<"form" | "processing" | "done">("form");
  const [qr, setQr] = useState<string | null>(null);
  const [showErrors, setShowErrors] = useState(false);

  // the dialog stays mounted: reset to the requested amount each time it opens
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setAmount(String(initialAmount ?? presets[0] ?? 2000));
      setStage("form");
      setShowErrors(false);
      if (!upi && user) setUpi(`${user.name.split(" ")[0].toLowerCase()}@okaxis`);
    }
  }

  const value = Math.round(Number(amount) || 0);
  const amountErr = value < 1 ? "Enter an amount" : value > MAX ? `Maximum ${inr(MAX)} per top-up` : null;
  const upiErr = !/^[\w.-]{2,}@[a-z]{2,}$/i.test(upi.trim()) ? "Enter a valid UPI ID, e.g. name@okaxis" : null;
  const cardErrs = {
    number: card.number.replace(/\s/g, "").length < 15 ? "Enter the full card number" : null,
    name: card.name.trim().length < 2 ? "Enter the name on card" : null,
    expiry: expiryError(card.expiry),
    cvv: !/^\d{3,4}$/.test(card.cvv) ? "3-digit CVV" : null,
  };
  const methodErr = method === "UPI" ? upiErr : method === "CARD" ? Object.values(cardErrs).find(Boolean) ?? null : null;

  // demo "scan to pay" QR (encodes a UPI intent; no real payment happens)
  useEffect(() => {
    if (method !== "UPI" || value < 1) return;
    QRCode.toDataURL(`upi://pay?pa=wallet.skymate@okicici&pn=SkyMate%20Wallet&am=${value}&cu=INR&tn=Wallet%20top-up`, {
      margin: 1,
      width: 160,
      color: { dark: "#05203C", light: "#FFFFFF" },
    })
      .then(setQr)
      .catch(() => setQr(null));
  }, [method, value]);

  async function pay() {
    setShowErrors(true);
    if (amountErr) return toast.error(amountErr);
    if (methodErr) return toast.error(methodErr);
    setStage("processing");
    const detail =
      method === "UPI" ? upi.trim() : method === "CARD" ? `${cardBrand(card.number) || "card"} •••• ${card.number.replace(/\s/g, "").slice(-4)}` : bank;
    try {
      // the gateway "Processing…" stays on screen for at least 1.5s
      const [res] = await Promise.all([
        fetch("/api/wallet/topup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ amount: value, method, detail }),
        }),
        new Promise((r) => setTimeout(r, 1500)),
      ]);
      const data = await res.json();
      if (!res.ok) {
        setStage("form");
        return toast.error(data.error ?? "Payment failed");
      }
      setStage("done");
      window.dispatchEvent(new Event(WALLET_EVENT));
      toast.success(`${inr(value)} added to your wallet`, { description: `New balance ${inr(data.balance)}` });
      onSuccess?.(data.balance);
      setTimeout(() => {
        setStage("form");
        onClose();
      }, 1400);
    } catch {
      setStage("form");
      toast.error("Network error. Nothing was charged.");
    }
  }

  const err = (msg: string | null) => (showErrors && msg ? <p className="mt-1 text-[11px] font-medium text-coral">{msg}</p> : null);

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[1200] flex items-end justify-center sm:items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <button className="absolute inset-0 bg-navy/60 backdrop-blur-[2px]" aria-label="Close" onClick={() => stage === "form" && onClose()} />
          <motion.div
            role="dialog"
            aria-modal
            aria-label="Add money to wallet"
            initial={{ y: 40, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ type: "spring", stiffness: 320, damping: 30 }}
            className="relative max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-surface shadow-lift sm:rounded-3xl"
          >
            {/* header */}
            <div className="relative overflow-hidden px-6 pb-6 pt-5 text-white" style={{ background: "linear-gradient(135deg,#05203C 0%,#0b3260 55%,#0770E3 120%)" }}>
              <div className="pointer-events-none absolute -right-10 -top-16 h-44 w-44 rounded-full bg-white/5" />
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-white/70">
                  <Wallet className="h-4 w-4 text-sunshine" /> SkyPay gateway
                </span>
                {stage === "form" && (
                  <button onClick={onClose} className="grid h-8 w-8 place-items-center rounded-full bg-white/10 hover:bg-white/20" aria-label="Close">
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
              <p className="mt-4 text-xs text-white/60">Adding to SkyMate wallet · balance {inr(user?.walletBalance ?? 0)}</p>
              <div className="mt-1 flex items-center">
                <span className="text-3xl font-bold text-white/60">₹</span>
                <input
                  aria-label="Amount"
                  inputMode="numeric"
                  value={amount}
                  disabled={stage !== "form"}
                  onChange={(e) => setAmount(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  className="w-full bg-transparent px-1 text-4xl font-bold outline-none placeholder:text-white/30"
                  placeholder="0"
                />
              </div>
              {showErrors && amountErr && <p className="text-xs font-medium text-sunshine">{amountErr}</p>}
              {stage === "form" && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {presets.map((p) => (
                    <button
                      key={p}
                      onClick={() => setAmount(String(p))}
                      className={clsx(
                        "rounded-full px-3 py-1 text-xs font-semibold transition",
                        value === p ? "bg-sunshine text-navy" : "bg-white/10 text-white hover:bg-white/20"
                      )}
                    >
                      {inr(p)}
                      {suggested && p === Math.min(MAX, Math.ceil(suggested / 100) * 100) ? " · needed" : ""}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="p-6">
              {stage === "form" && (
                <>
                  <div className="grid grid-cols-3 gap-1 rounded-2xl bg-canvas p-1">
                    {([
                      ["UPI", "UPI", Smartphone],
                      ["CARD", "Card", CreditCard],
                      ["NETBANKING", "Net banking", Landmark],
                    ] as const).map(([m, label, Icon]) => (
                      <button
                        key={m}
                        onClick={() => setMethod(m)}
                        className={clsx(
                          "flex items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-xs font-semibold transition",
                          method === m ? "bg-surface text-sky shadow-soft" : "text-muted hover:text-navy"
                        )}
                      >
                        <Icon className="h-4 w-4" /> {label}
                      </button>
                    ))}
                  </div>

                  <div className="mt-5">
                    {method === "UPI" && (
                      <div className="grid grid-cols-[1fr_auto] gap-4">
                        <div>
                          <label className="label" htmlFor="am-upi">UPI ID</label>
                          <input id="am-upi" className={clsx("input", showErrors && upiErr && "border-coral")} value={upi} onChange={(e) => setUpi(e.target.value)} placeholder="name@okaxis" />
                          {err(upiErr)}
                          <p className="mt-3 text-[11px] leading-relaxed text-muted">We&apos;ll send a collect request. Approve it in your UPI app, or scan the code.</p>
                        </div>
                        <div className="text-center">
                          <div className="h-28 w-28 rounded-xl border border-line bg-white p-1">
                            {/* eslint-disable-next-line @next/next/no-img-element -- QR is a data URL */}
                            {qr ? <img src={qr} alt="Demo UPI QR code" className="h-full w-full" /> : <div className="skeleton h-full w-full" />}
                          </div>
                          <p className="mt-1 text-[10px] text-muted">Pay via any UPI app</p>
                        </div>
                      </div>
                    )}
                    {method === "CARD" && (
                      <div className="space-y-3">
                        <div>
                          <label className="label" htmlFor="am-card">Card number</label>
                          <div className="relative">
                            <input
                              id="am-card"
                              inputMode="numeric"
                              autoComplete="cc-number"
                              className={clsx("input pr-24 tracking-wider", showErrors && cardErrs.number && "border-coral")}
                              value={card.number}
                              onChange={(e) => setCard((c) => ({ ...c, number: formatCard(e.target.value) }))}
                              placeholder="1234 5678 9012 3456"
                            />
                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-bold text-sky">{cardBrand(card.number)}</span>
                          </div>
                          {err(cardErrs.number)}
                        </div>
                        <div>
                          <label className="label" htmlFor="am-name">Name on card</label>
                          <input id="am-name" autoComplete="cc-name" className={clsx("input", showErrors && cardErrs.name && "border-coral")} value={card.name} onChange={(e) => setCard((c) => ({ ...c, name: e.target.value }))} />
                          {err(cardErrs.name)}
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="label" htmlFor="am-exp">Expiry</label>
                            <input id="am-exp" inputMode="numeric" autoComplete="cc-exp" className={clsx("input", showErrors && cardErrs.expiry && "border-coral")} value={card.expiry} onChange={(e) => setCard((c) => ({ ...c, expiry: formatExpiry(e.target.value) }))} placeholder="MM/YY" />
                            {err(cardErrs.expiry)}
                          </div>
                          <div>
                            <label className="label" htmlFor="am-cvv">CVV</label>
                            <input id="am-cvv" type="password" inputMode="numeric" autoComplete="cc-csc" className={clsx("input", showErrors && cardErrs.cvv && "border-coral")} value={card.cvv} onChange={(e) => setCard((c) => ({ ...c, cvv: e.target.value.replace(/\D/g, "").slice(0, 4) }))} placeholder="•••" />
                            {err(cardErrs.cvv)}
                          </div>
                        </div>
                      </div>
                    )}
                    {method === "NETBANKING" && (
                      <>
                        <label className="label" htmlFor="am-bank">Bank</label>
                        <select id="am-bank" className="input" value={bank} onChange={(e) => setBank(e.target.value)}>
                          {["HDFC Bank", "ICICI Bank", "State Bank of India", "Axis Bank", "Kotak Mahindra Bank"].map((b) => (
                            <option key={b}>{b}</option>
                          ))}
                        </select>
                      </>
                    )}
                  </div>

                  <button onClick={pay} className="btn-cta mt-6 h-12 w-full text-base">
                    <Lock className="h-4 w-4" /> Pay {value > 0 ? inr(value) : ""}
                  </button>
                  <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-muted">
                    <ShieldCheck className="h-3.5 w-3.5 text-mint" /> Demo gateway: no real money is charged
                  </p>
                </>
              )}

              {stage === "processing" && (
                <div className="flex flex-col items-center py-8 text-center">
                  <Loader2 className="h-11 w-11 animate-spin text-sky" />
                  <p className="mt-4 font-semibold">Processing…</p>
                  <p className="mt-1 text-xs text-muted">
                    {method === "UPI" ? `Waiting for approval on ${upi}` : method === "CARD" ? "Verifying card with your bank" : `Redirecting to ${bank}`}
                  </p>
                </div>
              )}

              {stage === "done" && (
                <div className="flex flex-col items-center py-8 text-center">
                  <svg viewBox="0 0 64 64" className="h-16 w-16" aria-hidden>
                    <motion.circle cx="32" cy="32" r="29" fill="none" stroke="#00A698" strokeWidth="4" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.45 }} />
                    <motion.path d="M19 33 l9 9 l17 -19" fill="none" stroke="#00A698" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.4, duration: 0.35 }} />
                  </svg>
                  <p className="mt-4 font-semibold">Payment successful</p>
                  <p className="text-sm text-muted">{inr(value)} added to your wallet</p>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
