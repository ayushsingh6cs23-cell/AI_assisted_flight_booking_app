"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Loader2, Lock, Mail, User, Zap } from "lucide-react";
import { useSession } from "@/components/providers/SessionProvider";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") || "/";
  const { setUser } = useSession();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(body: Record<string, string>) {
    setBusy(true);
    try {
      const res = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Something went wrong");
      setUser(data.user);
      toast.success(mode === "login" ? `Welcome back, ${data.user.name.split(" ")[0]}!` : "Account created. Welcome to SkyMate!");
      // only allow same-site relative redirects
      router.push(next.startsWith("/") && !next.startsWith("//") ? next : "/");
      router.refresh();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card w-full max-w-md p-6 sm:p-8">
      <h1 className="text-2xl font-bold">{mode === "login" ? "Welcome back" : "Create your account"}</h1>
      <p className="mt-1 text-sm text-muted">
        {mode === "login" ? "Log in to book, pay from your wallet and track trips." : "Book faster with saved travellers and a SkyMate wallet."}
      </p>

      {mode === "login" && (
        <button
          type="button"
          disabled={busy}
          onClick={() => submit({ email: "demo@skymate.app", password: "demo123" })}
          className="mt-6 flex w-full items-center gap-3 rounded-xl border border-sunshine bg-sunshine-50 px-4 py-3 text-left transition hover:bg-sunshine/20"
        >
          <Zap className="h-5 w-5 shrink-0 text-sunset" />
          <span>
            <span className="block text-sm font-semibold">Use the demo account</span>
            <span className="block text-xs text-muted">demo@skymate.app · demo123 · ₹10,000 wallet</span>
          </span>
        </button>
      )}

      <form
        className="mt-6 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          submit(mode === "login" ? { email, password } : { name, email, password });
        }}
      >
        {mode === "signup" && (
          <div>
            <label className="label" htmlFor="name">Full name</label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input id="name" className="input pl-9" value={name} onChange={(e) => setName(e.target.value)} placeholder="Aarav Sharma" autoComplete="name" required />
            </div>
          </div>
        )}
        <div>
          <label className="label" htmlFor="email">Email</label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input id="email" type="email" className="input pl-9" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" required />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="password">Password</label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              id="password"
              type="password"
              className="input pl-9"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === "signup" ? "At least 6 characters" : "••••••"}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              minLength={mode === "signup" ? 6 : undefined}
              required
            />
          </div>
        </div>
        <button type="submit" disabled={busy} className="btn-primary h-12 w-full">
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}
          {mode === "login" ? "Log in" : "Create account"}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-muted">
        {mode === "login" ? (
          <>New to SkyMate? <Link href={`/signup${next !== "/" ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-semibold text-sky hover:underline">Create an account</Link></>
        ) : (
          <>Already have an account? <Link href={`/login${next !== "/" ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-semibold text-sky hover:underline">Log in</Link></>
        )}
      </p>
    </div>
  );
}
