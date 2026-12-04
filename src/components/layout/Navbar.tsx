"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import clsx from "clsx";
import { toast } from "sonner";
import { Briefcase, Info, LogOut, Menu, Navigation, Search, User, Wallet, X } from "lucide-react";
import { Logo } from "@/components/ui/Logo";
import { useSession } from "@/components/providers/SessionProvider";
import { inr } from "@/lib/format";

const LINKS = [
  { href: "/", label: "Search", icon: Search, match: (p: string) => p === "/" || p.startsWith("/search") || p.startsWith("/book") },
  { href: "/trips", label: "Trips", icon: Briefcase, match: (p: string) => p.startsWith("/trips") },
  { href: "/track", label: "Track", icon: Navigation, match: (p: string) => p.startsWith("/track") },
  { href: "/about", label: "About", icon: Info, match: (p: string) => p.startsWith("/about") },
];

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, setUser } = useSession();
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setMenu(false);
    setOpen(false);
    toast.success("Signed out");
    router.push("/");
    router.refresh();
  }

  const walletChip = (
    <Link
      href="/wallet"
      onClick={() => setOpen(false)}
      className={clsx(
        "flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-semibold transition",
        pathname.startsWith("/wallet") ? "border-sky bg-sky-50 text-sky" : "border-line bg-surface text-navy hover:border-sky/40"
      )}
      title="Wallet balance"
    >
      <Wallet className="h-4 w-4 text-sunset" />
      {user ? inr(user.walletBalance) : "Wallet"}
    </Link>
  );

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface/90 backdrop-blur">
      <nav className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4 sm:px-6">
        <Logo />

        <div className="hidden items-center gap-1 md:flex">
          {LINKS.map(({ href, label, icon: Icon, match }) => (
            <Link
              key={href}
              href={href}
              className={clsx(
                "flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition",
                match(pathname) ? "bg-sky-50 text-sky" : "text-muted hover:bg-canvas hover:text-navy"
              )}
            >
              <Icon className="h-4 w-4" />
              {label}
            </Link>
          ))}
        </div>

        <div className="ml-auto hidden items-center gap-3 md:flex">
          {loading ? (
            <div className="skeleton h-9 w-44" />
          ) : user ? (
            <>
              {walletChip}
              <div className="relative">
                <button
                  onClick={() => setMenu((m) => !m)}
                  className="flex items-center gap-2 rounded-full border border-line py-1 pl-1 pr-3 text-sm font-medium hover:bg-canvas"
                  aria-haspopup="menu"
                  aria-expanded={menu}
                >
                  <span className="grid h-7 w-7 place-items-center rounded-full bg-navy text-xs font-bold text-white">
                    {user.name.slice(0, 1).toUpperCase()}
                  </span>
                  {user.name.split(" ")[0]}
                </button>
                {menu && (
                  <>
                    <button className="fixed inset-0 z-40 cursor-default" aria-label="Close menu" onClick={() => setMenu(false)} />
                    <div className="card absolute right-0 z-50 mt-2 w-56 overflow-hidden p-1.5" role="menu">
                      <div className="px-3 py-2">
                        <p className="truncate text-sm font-semibold">{user.name}</p>
                        <p className="truncate text-xs text-muted">{user.email}</p>
                      </div>
                      <div className="my-1 border-t border-line" />
                      <Link href="/profile" onClick={() => setMenu(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-canvas">
                        <User className="h-4 w-4" /> Profile & travellers
                      </Link>
                      <Link href="/trips" onClick={() => setMenu(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-canvas">
                        <Briefcase className="h-4 w-4" /> My trips
                      </Link>
                      <button onClick={logout} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-coral hover:bg-coral-50">
                        <LogOut className="h-4 w-4" /> Sign out
                      </button>
                    </div>
                  </>
                )}
              </div>
            </>
          ) : (
            <>
              <Link href="/login" className="btn-ghost">Log in</Link>
              <Link href="/signup" className="btn-primary">Sign up</Link>
            </>
          )}
        </div>

        {/* mobile */}
        <div className="ml-auto flex items-center gap-2 md:hidden">
          {user && walletChip}
          <button className="grid h-10 w-10 place-items-center rounded-xl border border-line" onClick={() => setOpen((o) => !o)} aria-label="Menu">
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </nav>

      {open && (
        <div className="border-t border-line bg-surface px-4 pb-4 pt-2 md:hidden">
          {[...LINKS, { href: "/wallet", label: "Wallet", icon: Wallet, match: (p: string) => p.startsWith("/wallet") }, { href: "/profile", label: "Profile", icon: User, match: (p: string) => p.startsWith("/profile") }].map(
            ({ href, label, icon: Icon, match }) => (
              <Link
                key={href}
                href={href}
                onClick={() => setOpen(false)}
                className={clsx("flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium", match(pathname) ? "bg-sky-50 text-sky" : "text-navy")}
              >
                <Icon className="h-4 w-4" /> {label}
              </Link>
            )
          )}
          <div className="mt-2 border-t border-line pt-3">
            {user ? (
              <button onClick={logout} className="btn-ghost w-full text-coral">
                <LogOut className="h-4 w-4" /> Sign out ({user.email})
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link href="/login" onClick={() => setOpen(false)} className="btn-ghost">Log in</Link>
                <Link href="/signup" onClick={() => setOpen(false)} className="btn-primary">Sign up</Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
