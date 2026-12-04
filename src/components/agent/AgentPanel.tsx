"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Fragment, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import clsx from "clsx";
import { ArrowUp, Bot, Cpu, LogIn, PenLine, RotateCcw, Sparkles, WifiOff, X } from "lucide-react";
import { AGENT_SUGGESTIONS, type AgentAction } from "@/lib/agent/types";
import { fillBookingForm, useAutofillStore } from "@/lib/autofill";
import { useSession, WALLET_EVENT } from "@/components/providers/SessionProvider";
import { AddMoneyDialog } from "@/components/wallet/AddMoneyDialog";
import { AgentCardView } from "./AgentCards";
import { hydrateAgent, newChat, registerAgentExecutor, sendAgentMessage, setAgentOpen, useAgentStore } from "./agentStore";

/** **bold**, "- " bullet lists and line breaks. Nothing else, no HTML. */
function Markdown({ text }: { text: string }) {
  const inline = (s: string) =>
    s.split(/(\*\*[^*]+\*\*)/g).map((part, i) => (part.startsWith("**") && part.endsWith("**") ? <b key={i}>{part.slice(2, -2)}</b> : <Fragment key={i}>{part}</Fragment>));
  const blocks: Array<{ list: boolean; lines: string[] }> = [];
  for (const line of text.split("\n")) {
    const isItem = /^\s*[-*•]\s+/.test(line);
    const last = blocks[blocks.length - 1];
    if (last && last.list === isItem) last.lines.push(line);
    else blocks.push({ list: isItem, lines: [line] });
  }
  return (
    <>
      {blocks.map((b, i) =>
        b.list ? (
          <ul key={i} className="my-1 list-disc space-y-0.5 pl-4">
            {b.lines.map((l, j) => (
              <li key={j}>{inline(l.replace(/^\s*[-*•]\s+/, ""))}</li>
            ))}
          </ul>
        ) : (
          <p key={i} className="whitespace-pre-wrap">
            {b.lines.filter((l, j) => l.trim() || j < b.lines.length - 1).map((l, j) => (
              <Fragment key={j}>
                {j > 0 && <br />}
                {inline(l)}
              </Fragment>
            ))}
          </p>
        )
      )}
    </>
  );
}

export function AgentPanel() {
  const { user, loading } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const { open, busy, messages, hydrated } = useAgentStore();
  const autofill = useAutofillStore();
  const [input, setInput] = useState("");
  const [addMoney, setAddMoney] = useState<number | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => hydrateAgent(), []);

  // ≥1024px: make room for the panel so it never covers the page (e.g. the Pay button)
  useEffect(() => {
    document.documentElement.classList.toggle("agent-open", open && hydrated);
  }, [open, hydrated]);

  // client actions requested by the agent
  useEffect(
    () =>
      registerAgentExecutor((actions: AgentAction[]) => {
        void (async () => {
          const fills: Extract<AgentAction, { type: "fillBookingForm" }>[] = [];
          for (const a of actions) {
            if (a.type === "navigate") {
              router.push(a.url);
              // on phones the panel is full-screen: get out of the way so the form is visible
              if (window.innerWidth < 640 && a.url.startsWith("/book/")) setAgentOpen(false);
            } else if (a.type === "fillBookingForm") fills.push(a);
            else if (a.type === "openAddMoney") setAddMoney(a.amount);
            else if (a.type === "refreshWallet") window.dispatchEvent(new Event(WALLET_EVENT));
          }
          // one passenger at a time (the store queues until the form mounts)
          for (const f of fills) await fillBookingForm({ travellerIndex: f.travellerIndex, fields: f.fields, contact: f.contact, travellerId: f.travellerId });
        })();
      }),
    [router]
  );

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [messages.length, busy, open]);

  useEffect(() => {
    if (open && window.innerWidth >= 640) inputRef.current?.focus();
  }, [open]);

  const lastBrain = [...messages].reverse().find((m) => m.mode);

  function submit(text = input) {
    if (!text.trim() || busy) return;
    setInput("");
    void sendAgentMessage(text);
  }

  return (
    <>
      {/* launcher */}
      <AnimatePresence>
        {!open && (
          <motion.button
            key="fab"
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.6, opacity: 0 }}
            onClick={() => setAgentOpen(true)}
            className="no-print fixed bottom-5 right-5 z-[1100] flex h-14 w-14 items-center justify-center rounded-full bg-sky text-white shadow-lift transition hover:bg-sky-600 sm:bottom-6 sm:right-6"
            aria-label="Ask SkyMate"
          >
            <span className="absolute inset-0 animate-ping rounded-full bg-sky opacity-25 [animation-duration:2.5s]" />
            <Sparkles className="relative h-6 w-6" />
          </motion.button>
        )}
      </AnimatePresence>

      {/* panel */}
      <AnimatePresence>
        {open && hydrated && (
          <motion.aside
            key="panel"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 380, damping: 36 }}
            className="no-print fixed inset-0 z-[1100] flex flex-col bg-canvas shadow-lift sm:inset-y-0 sm:left-auto sm:right-0 sm:w-[400px] sm:border-l sm:border-line"
            role="dialog"
            aria-label="SkyMate assistant"
          >
            <header className="flex items-center gap-3 bg-navy px-4 py-3 text-white">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-sky">
                <Bot className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold">SkyMate</p>
                {lastBrain ? (
                  <span
                    title={lastBrain.model ? `Model: ${lastBrain.model}` : "Rule-based assistant (works without internet)"}
                    className={clsx(
                      "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold",
                      lastBrain.mode === "gemini" ? "bg-sky/25 text-white" : "bg-sunshine text-navy"
                    )}
                  >
                    {lastBrain.mode === "gemini" ? <Cpu className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
                    {lastBrain.mode === "gemini" ? `Gemini${lastBrain.model ? ` · ${lastBrain.model.replace(/^gemini-/, "")}` : ""}` : "Offline mode"}
                  </span>
                ) : (
                  <p className="text-[11px] text-white/60">Your AI travel assistant</p>
                )}
              </div>
              {messages.length > 0 && (
                <button onClick={newChat} className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold text-white/80 hover:bg-white/10" title="New chat">
                  <RotateCcw className="h-3.5 w-3.5" /> New chat
                </button>
              )}
              <button onClick={() => setAgentOpen(false)} className="rounded-lg p-1.5 hover:bg-white/10" aria-label="Close">
                <X className="h-5 w-5" />
              </button>
            </header>

            <div ref={scroller} className="flex-1 space-y-3 overflow-y-auto px-3 py-4">
              {!loading && !user ? (
                <div className="card mt-6 p-5 text-center">
                  <LogIn className="mx-auto h-8 w-8 text-sky" />
                  <p className="mt-2 font-bold">Log in to chat with SkyMate</p>
                  <p className="mt-1 text-xs text-muted">I book with your saved travellers and pay from your wallet, so I need to know who you are.</p>
                  <Link href={`/login?next=${encodeURIComponent(pathname)}`} className="btn-primary mt-4">
                    Log in
                  </Link>
                  <p className="mt-2 text-[11px] text-muted">Demo: demo@skymate.app / demo123</p>
                </div>
              ) : messages.length === 0 ? (
                <div className="pt-4">
                  <div className="text-center">
                    <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-50 text-sky">
                      <Sparkles className="h-6 w-6" />
                    </span>
                    <p className="mt-3 font-bold">Hi{user ? ` ${user.name.split(" ")[0]}` : ""}! Where to?</p>
                    <p className="mt-1 text-xs text-muted">I can search, book, pay from your wallet, track and cancel. Just ask.</p>
                  </div>
                  <div className="mt-5 space-y-2">
                    {AGENT_SUGGESTIONS.map((s) => (
                      <button key={s} onClick={() => submit(s)} className="block w-full rounded-xl border border-line bg-white px-3 py-2.5 text-left text-xs font-medium transition hover:border-sky hover:text-sky">
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((m) => (
                  <div key={m.id} className={clsx("flex flex-col gap-2", m.role === "user" ? "items-end" : "items-start")}>
                    {m.text && (
                      <div
                        className={clsx(
                          "max-w-[88%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed",
                          m.role === "user" ? "rounded-br-md bg-sky text-white" : m.error ? "rounded-bl-md bg-coral-50 text-coral" : "rounded-bl-md border border-line bg-white text-navy"
                        )}
                      >
                        <Markdown text={m.text} />
                      </div>
                    )}
                    {m.cards?.map((c, i) => (
                      <div key={i} className="w-full">
                        <AgentCardView card={c} msgId={m.id} index={i} done={m.done?.[i]} onAddMoney={setAddMoney} />
                      </div>
                    ))}
                  </div>
                ))
              )}
              {busy && (
                <div className="flex w-fit items-center gap-1 rounded-2xl rounded-bl-md border border-line bg-white px-4 py-3" aria-label="SkyMate is typing">
                  {[0, 1, 2].map((i) => (
                    <span key={i} className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted" style={{ animationDelay: `${i * 0.15}s` }} />
                  ))}
                </div>
              )}
              {autofill.filling && (
                <p className="flex items-center gap-1.5 px-1 text-[11px] font-semibold text-sky">
                  <PenLine className="h-3.5 w-3.5 animate-pulse" /> Filling the booking form…
                </p>
              )}
            </div>

            {user && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  submit();
                }}
                className="border-t border-line bg-white p-3"
              >
                <div className="flex items-end gap-2 rounded-2xl border border-line bg-canvas p-1.5 pl-3 focus-within:border-sky focus-within:ring-2 focus-within:ring-sky/20">
                  <textarea
                    ref={inputRef}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        submit();
                      }
                    }}
                    rows={1}
                    placeholder="Ask SkyMate anything…"
                    className="max-h-28 min-h-[36px] flex-1 resize-none bg-transparent py-2 text-sm outline-none placeholder:text-muted"
                    aria-label="Message SkyMate"
                  />
                  <button type="submit" disabled={busy || !input.trim()} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky text-white transition disabled:opacity-40" aria-label="Send">
                    <ArrowUp className="h-4 w-4" />
                  </button>
                </div>
              </form>
            )}
          </motion.aside>
        )}
      </AnimatePresence>

      <AddMoneyDialog
        open={addMoney !== null}
        onClose={() => setAddMoney(null)}
        suggested={addMoney ?? undefined}
        initialAmount={addMoney ?? undefined}
        onSuccess={() => {
          setAddMoney(null);
          window.dispatchEvent(new Event(WALLET_EVENT));
        }}
      />
    </>
  );
}
