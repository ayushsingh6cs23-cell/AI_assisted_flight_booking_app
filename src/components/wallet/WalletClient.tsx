"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import clsx from "clsx";
import { motion } from "framer-motion";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Gift,
  LogIn,
  Plane,
  Plus,
  ReceiptText,
  RotateCcw,
  Undo2,
  Wallet,
  Wifi,
} from "lucide-react";
import type { WalletSummary } from "@/lib/bookings";
import { inr } from "@/lib/format";
import { EmptyState } from "@/components/ui/primitives";
import { useSession, WALLET_EVENT } from "@/components/providers/SessionProvider";
import { AddMoneyDialog } from "./AddMoneyDialog";
import { SpendChart } from "./SpendChart";

type Txn = WalletSummary["transactions"][number];
type Filter = "ALL" | "ADDED" | "SPENT" | "REFUNDS" | "CASHBACK";

const FILTERS: Array<{ key: Filter; label: string; match: (t: Txn) => boolean }> = [
  { key: "ALL", label: "All", match: () => true },
  { key: "ADDED", label: "Added", match: (t) => t.type === "CREDIT" },
  { key: "SPENT", label: "Spent", match: (t) => t.type === "DEBIT" },
  { key: "REFUNDS", label: "Refunds", match: (t) => t.type === "REFUND" },
  { key: "CASHBACK", label: "Cashback", match: (t) => t.type === "CASHBACK" || t.type === "CASHBACK_REVERSAL" },
];

/** Ledger colours: credit = mint, debit = coral, refund = sky, cashback = yellow, reversal = muted yellow. */
export const TXN_META: Record<Txn["type"], { label: string; icon: typeof Plus; iconCls: string; amountCls: string; sign: "+" | "−" }> = {
  CREDIT: { label: "Money added", icon: ArrowDownLeft, iconCls: "bg-mint-50 text-mint", amountCls: "text-mint", sign: "+" },
  DEBIT: { label: "Flight booking", icon: ArrowUpRight, iconCls: "bg-coral-50 text-coral", amountCls: "text-coral", sign: "−" },
  REFUND: { label: "Refund", icon: RotateCcw, iconCls: "bg-sky-50 text-sky", amountCls: "text-sky", sign: "+" },
  CASHBACK: { label: "Cashback", icon: Gift, iconCls: "bg-sunshine/25 text-[#9a6a00]", amountCls: "text-[#9a6a00]", sign: "+" },
  CASHBACK_REVERSAL: { label: "Cashback reversed", icon: Undo2, iconCls: "bg-sunshine-50 text-[#b49a55]", amountCls: "text-[#b49a55]", sign: "−" },
};

const METHOD_LABEL: Record<string, string> = { UPI: "UPI", CARD: "Card", NETBANKING: "Net banking", WALLET: "Wallet", SYSTEM: "SkyMate" };

const fmtDate = (s: string) => new Date(s.replace(" ", "T") + "Z").toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export function WalletClient() {
  const { user, loading: sessionLoading } = useSession();
  const [data, setData] = useState<WalletSummary | null>(null);
  const [filter, setFilter] = useState<Filter>("ALL");
  const [dialog, setDialog] = useState<{ open: boolean; amount?: number; key: number }>({ open: false, key: 0 });

  const load = useCallback(async () => {
    const r = await fetch("/api/wallet", { cache: "no-store" });
    if (r.ok) setData(await r.json());
  }, []);

  useEffect(() => {
    if (!user) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch once the session is known
    void load();
    const onChange = () => void load();
    window.addEventListener(WALLET_EVENT, onChange);
    return () => window.removeEventListener(WALLET_EVENT, onChange);
  }, [user, load]);

  const openAdd = (amount?: number) => setDialog((d) => ({ open: true, amount, key: d.key + 1 }));

  if (!sessionLoading && !user) {
    return (
      <EmptyState icon={LogIn} title="Log in to use your wallet" action={<Link href="/login?next=/wallet" className="btn-primary">Log in</Link>}>
        Add money once, then book in one tap, with instant refunds and cashback.
      </EmptyState>
    );
  }

  const list = (data?.transactions ?? []).filter(FILTERS.find((f) => f.key === filter)!.match);
  const balance = data?.balance ?? user?.walletBalance ?? 0;
  const walletNo = user ? `SKY ${user.id.replace(/-/g, "").slice(0, 4).toUpperCase()} •••• ${user.id.replace(/-/g, "").slice(-4).toUpperCase()}` : "";

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        {/* Balance card */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative overflow-hidden rounded-3xl p-6 text-white shadow-lift sm:p-7"
          style={{ background: "linear-gradient(135deg,#05203C 0%,#0b3260 50%,#0770E3 130%)" }}
        >
          <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-white/[0.06]" />
          <div className="pointer-events-none absolute -bottom-24 right-20 h-56 w-56 rounded-full bg-sky/20 blur-2xl" />
          <div className="relative flex items-start justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-white/70">
              <Wallet className="h-4 w-4 text-sunshine" /> SkyMate Wallet
            </div>
            <Wifi className="h-5 w-5 rotate-90 text-white/50" />
          </div>
          <div className="relative mt-6 flex items-center gap-3">
            <span className="h-8 w-11 rounded-md bg-gradient-to-br from-sunshine to-[#d99a00] shadow-inner" aria-hidden />
            <span className="text-xs text-white/60">Available balance</span>
          </div>
          <p className="relative mt-1 text-4xl font-bold tracking-tight sm:text-5xl">{data || user ? inr(balance) : "—"}</p>
          <div className="relative mt-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-sm font-semibold uppercase tracking-wider">{user?.name}</p>
              <p className="text-xs tracking-widest text-white/60">{walletNo}</p>
            </div>
            <button onClick={() => openAdd()} className="btn bg-sunset text-white shadow-soft hover:bg-sunset-600">
              <Plus className="h-4 w-4" /> Add money
            </button>
          </div>
          <div className="relative mt-5 flex flex-wrap gap-2 border-t border-white/10 pt-4">
            {[500, 1000, 5000].map((a) => (
              <button key={a} onClick={() => openAdd(a)} className="rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-semibold transition hover:bg-white/20">
                + Add {inr(a)}
              </button>
            ))}
          </div>
        </motion.div>

        {/* Stats */}
        <div className="grid grid-cols-2 gap-3">
          <Stat label="Cashback earned" value={data ? inr(data.totals.cashbackNet) : null} sub={data && data.totals.cashbackReversed ? `${inr(data.totals.cashbackReversed)} reversed on cancellations` : "2% back on every booking"} accent="bg-sunshine/25 text-[#9a6a00]" icon={Gift} />
          <Stat label="Total spent" value={data ? inr(data.totals.spent) : null} sub={data ? `${inr(data.totals.netSpent)} after refunds` : ""} accent="bg-coral-50 text-coral" icon={ArrowUpRight} />
          <Stat label="Total refunded" value={data ? inr(data.totals.refunded) : null} sub="Instant, back to wallet" accent="bg-sky-50 text-sky" icon={RotateCcw} />
          <Stat label="Money added" value={data ? inr(data.totals.added) : null} sub="Via UPI, card and net banking" accent="bg-mint-50 text-mint" icon={ArrowDownLeft} />
        </div>
      </div>

      {/* Spend summary chart */}
      <section className="card p-5">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-base font-bold">Spending by month</h2>
            <p className="text-xs text-muted">Flight payments and refunds, last 6 months</p>
          </div>
        </div>
        {data ? <SpendChart months={data.monthly} /> : <div className="skeleton h-52" />}
      </section>

      {/* Ledger */}
      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2 className="text-base font-bold">Transactions</h2>
            <p className="text-xs text-muted">Every rupee, mapped to its booking</p>
          </div>
          <div className="flex flex-wrap gap-1 rounded-xl bg-canvas p-1">
            {FILTERS.map((f) => {
              const n = (data?.transactions ?? []).filter(f.match).length;
              return (
                <button
                  key={f.key}
                  onClick={() => setFilter(f.key)}
                  className={clsx("rounded-lg px-3 py-1.5 text-xs font-semibold transition", filter === f.key ? "bg-surface text-sky shadow-soft" : "text-muted hover:text-navy")}
                >
                  {f.label} {data && <span className="opacity-60">{n}</span>}
                </button>
              );
            })}
          </div>
        </div>

        {!data && (
          <div className="space-y-3 p-5">
            {Array.from({ length: 5 }, (_, i) => <div key={i} className="skeleton h-14" />)}
          </div>
        )}
        {data && list.length === 0 && (
          <div className="p-5">
            <EmptyState icon={ReceiptText} title="No transactions here yet">
              {filter === "ALL" ? "Add money to get started." : "Try another filter."}
            </EmptyState>
          </div>
        )}
        {data && list.length > 0 && (
          <ul className="divide-y divide-line">
            {list.map((t) => (
              <LedgerRow key={t.id} t={t} />
            ))}
          </ul>
        )}
      </section>

      <AddMoneyDialog key={dialog.key} open={dialog.open} initialAmount={dialog.amount} onClose={() => setDialog((d) => ({ ...d, open: false }))} />
    </div>
  );
}

function Stat({ label, value, sub, accent, icon: Icon }: { label: string; value: string | null; sub: string; accent: string; icon: typeof Gift }) {
  return (
    <div className="card p-4">
      <span className={clsx("grid h-9 w-9 place-items-center rounded-xl", accent)}>
        <Icon className="h-4 w-4" />
      </span>
      <p className="mt-3 text-[11px] font-semibold uppercase tracking-wider text-muted">{label}</p>
      {value === null ? <div className="skeleton mt-1 h-7 w-24" /> : <p className="mt-0.5 text-xl font-bold">{value}</p>}
      <p className="mt-0.5 text-[11px] leading-snug text-muted">{sub}</p>
    </div>
  );
}

function LedgerRow({ t }: { t: Txn }) {
  const m = TXN_META[t.type];
  const Icon = m.icon;
  return (
    <li className="grid grid-cols-[auto_1fr_auto] items-center gap-3 px-5 py-3.5 transition hover:bg-canvas/60">
      <span className={clsx("grid h-10 w-10 place-items-center rounded-full", m.iconCls)}>
        <Icon className="h-4.5 w-4.5" />
      </span>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-sm font-semibold">{m.label}</span>
          {t.method && <span className="chip bg-canvas text-muted">{METHOD_LABEL[t.method] ?? t.method}</span>}
          {t.booking && (
            <Link
              href={`/trips/${t.booking.pnr}`}
              className="chip bg-sky-50 text-sky ring-1 ring-sky/15 transition hover:bg-sky hover:text-white"
              title={`Open ticket ${t.booking.pnr}`}
            >
              <Plane className="h-3 w-3 rotate-45" />
              {t.booking.pnr} · {t.booking.from}→{t.booking.to}
            </Link>
          )}
        </div>
        <p className="mt-0.5 truncate text-xs text-muted">
          {fmtDate(t.createdAt)} · {t.reference}
          {t.note && t.type === "CREDIT" ? ` · ${t.note.replace(/^Added money via /, "")}` : ""}
        </p>
      </div>
      <div className="text-right">
        <p className={clsx("font-bold", m.amountCls)}>
          {m.sign}
          {inr(t.amount)}
        </p>
        <p className="text-[11px] text-muted">Bal {inr(t.balanceAfter)}</p>
      </div>
    </li>
  );
}
