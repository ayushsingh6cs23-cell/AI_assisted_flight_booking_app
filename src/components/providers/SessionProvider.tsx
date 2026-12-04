"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  walletBalance: number;
};

type SessionCtx = {
  user: SessionUser | null;
  loading: boolean;
  /** re-fetch the user (e.g. after a wallet change) */
  refresh: () => Promise<SessionUser | null>;
  setUser: (u: SessionUser | null) => void;
};

const Ctx = createContext<SessionCtx | null>(null);

/** Fire this anywhere after the balance changes: window.dispatchEvent(new Event(WALLET_EVENT)) */
export const WALLET_EVENT = "skymate:wallet-changed";

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      const data = await res.json();
      setUser(data.user ?? null);
      return data.user ?? null;
    } catch {
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial session load
    refresh();
    const onWallet = () => void refresh();
    // keep the navbar balance chip in sync: same-tab events, other tabs, and returning to the tab
    const channel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("skymate-wallet") : null;
    const onLocal = () => {
      void refresh();
      channel?.postMessage("changed");
    };
    if (channel) channel.onmessage = onWallet;
    const onVisible = () => document.visibilityState === "visible" && void refresh();
    window.addEventListener(WALLET_EVENT, onLocal);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener(WALLET_EVENT, onLocal);
      document.removeEventListener("visibilitychange", onVisible);
      channel?.close();
    };
  }, [refresh]);

  return <Ctx.Provider value={{ user, loading, refresh, setUser }}>{children}</Ctx.Provider>;
}

export function useSession() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useSession must be used inside <SessionProvider>");
  return ctx;
}
