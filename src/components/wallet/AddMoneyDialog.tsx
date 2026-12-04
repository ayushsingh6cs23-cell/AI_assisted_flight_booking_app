"use client";

import { useState } from "react";
import clsx from "clsx";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import { CheckCircle2, CreditCard, Landmark, Loader2, ShieldCheck, Smartphone, X } from "lucide-react";
import { inr } from "@/lib/format";
import { useSession, WALLET_EVENT } from "@/components/providers/SessionProvider";

type Method = "UPI" | "CARD" | "NETBANKING";

/** Mock payment gateway for wallet top-ups (UPI / card / net banking). */
export function AddMoneyDialog({
  open,
  onClose,
  suggested,
  onSuccess,
}: {
  open: boolean;
  onClose: () => void;
  suggested?: number;
  onSuccess?: (balance: number) => void;
}) {
  const { user } = useSession();
  const presets = [...new Set([suggested ? Math.ceil(suggested / 100) * 100 : null, 1000, 2000, 5000, 10000].filter(Boolean) as number[])].slice(0, 4);
  const [amount, setAmount] = useState<string>(String(presets[0] ?? 2000));
  const [method, setMethod] = useState<Method>("UPI");
  const [upi, setUpi] = useState(user ? `${user.name.split(" ")[0].toLowerCase()}@okaxis` : "");
  const [card, setCard] = useState("4242 4242 4242 4242");
  const [bank, setBank] = useState("HDFC Bank");
  const [stage, setStage] = useState<"form" | "processing" | "done">("form");

  const value = Math.round(Number(amount));
  const valid = value >= 1 && value <= 100000;

  async function pay() {
    if (!valid) return toast.error("Enter an amount between ₹1 and ₹1,00,000");
    if (method === "UPI" && !/^[\w.-]{2,}@[a-z]{2,}$/i.test(upi)) return toast.error("Enter a valid UPI ID, e.g. name@okaxis");
    if (method === "CARD" && card.replace(/\s/g, "").length < 12) return toast.error("Enter a valid card number");
    setStage("processing");
    // simulate the gateway round trip
    await new Promise((r) => setTimeout(r, 1300));
    const detail = method === "UPI" ? upi : method === "CARD" ? `card •••• ${card.replace(/\s/g, "").slice(-4)}` : bank;
    const res = await fetch("/api/wallet/topup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount: value, method, detail }),
    });
    const data = await res.json();
    if (!res.ok) {
      setStage("form");
      return toast.error(data.error ?? "Payment failed");
    }
    setStage("done");
    window.dispatchEvent(new Event(WALLET_EVENT));
    toast.success(`${inr(value)} added to your wallet`);
    onSuccess?.(data.balance);
    setTimeout(() => {
      setStage("form");
      onClose();
    }, 1100);
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <button className="absolute inset-0 bg-navy/50" aria-label="Close" onClick={() => stage === "form" && onClose()} />
          <motion.div
            role="dialog"
            aria-modal
            aria-label="Add money to wallet"
            initial={{ y: 30, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 30, opacity: 0 }}
            className="relative w-full max-w-md rounded-t-3xl bg-surface p-6 shadow-lift sm:rounded-3xl"
          >
            {stage === "form" && (
              <>
                <div className="flex items-start justify-between">
                  <div>
                    <h2 className="text-lg font-bold">Add money</h2>
                    <p className="text-xs text-muted">Balance: {inr(user?.walletBalance ?? 0)}</p>
                  </div>
                  <button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full border border-line" aria-label="Close">
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <label className="label mt-5" htmlFor="am-amount">Amount</label>
                <div className="flex items-center rounded-xl border border-line px-3 focus-within:border-sky focus-within:ring-2 focus-within:ring-sky/20">
                  <span className="text-xl font-bold text-muted">₹</span>
                  <input
                    id="am-amount"
                    inputMode="numeric"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, "").slice(0, 6))}
                    className="h-14 w-full bg-transparent px-2 text-2xl font-bold outline-none"
                  />
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {presets.map((p, i) => (
                    <button
                      key={p}
                      onClick={() => setAmount(String(p))}
                      className={clsx("rounded-full border px-3 py-1 text-xs font-semibold", value === p ? "border-sky bg-sky-50 text-sky" : "border-line hover:border-sky/40")}
                    >
                      {inr(p)}
                      {i === 0 && suggested ? " · needed" : ""}
                    </button>
                  ))}
                </div>

                <div className="mt-5 grid grid-cols-3 gap-2">
                  {([
                    ["UPI", "UPI", Smartphone],
                    ["CARD", "Card", CreditCard],
                    ["NETBANKING", "Net banking", Landmark],
                  ] as const).map(([m, label, Icon]) => (
                    <button
                      key={m}
                      onClick={() => setMethod(m)}
                      className={clsx("rounded-xl border px-2 py-3 text-xs font-semibold", method === m ? "border-sky bg-sky-50 text-sky" : "border-line hover:border-sky/40")}
                    >
                      <Icon className="mx-auto mb-1 h-4 w-4" />
                      {label}
                    </button>
                  ))}
                </div>

                <div className="mt-4">
                  {method === "UPI" && (
                    <>
                      <label className="label" htmlFor="am-upi">UPI ID</label>
                      <input id="am-upi" className="input" value={upi} onChange={(e) => setUpi(e.target.value)} placeholder="name@okaxis" />
                    </>
                  )}
                  {method === "CARD" && (
                    <>
                      <label className="label" htmlFor="am-card">Card number (test card)</label>
                      <input id="am-card" className="input" value={card} onChange={(e) => setCard(e.target.value)} inputMode="numeric" />
                    </>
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

                <button onClick={pay} disabled={!valid} className="btn-cta mt-6 h-12 w-full text-base">
                  Pay {valid ? inr(value) : ""}
                </button>
                <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-muted">
                  <ShieldCheck className="h-3.5 w-3.5 text-mint" /> Demo gateway: no real money is charged
                </p>
              </>
            )}
            {stage === "processing" && (
              <div className="flex flex-col items-center py-10 text-center">
                <Loader2 className="h-10 w-10 animate-spin text-sky" />
                <p className="mt-4 font-semibold">Processing {inr(value)} via {method === "UPI" ? "UPI" : method === "CARD" ? "card" : "net banking"}…</p>
                <p className="mt-1 text-xs text-muted">{method === "UPI" ? `Approve the request on ${upi}` : "Contacting your bank"}</p>
              </div>
            )}
            {stage === "done" && (
              <div className="flex flex-col items-center py-10 text-center">
                <motion.div initial={{ scale: 0.4 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 15 }}>
                  <CheckCircle2 className="h-14 w-14 text-mint" />
                </motion.div>
                <p className="mt-4 font-semibold">Payment successful</p>
                <p className="text-sm text-muted">{inr(value)} added to your wallet</p>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
