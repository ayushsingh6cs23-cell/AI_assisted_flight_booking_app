"use client";

/**
 * Chat panel store (lives as long as the tab; persisted in sessionStorage).
 * Anyone can call openAgent("…") to open the panel and send a message, e.g.
 * the home page prompt bar.
 */
import { useSyncExternalStore } from "react";
import type { AgentAction, AgentCard, AgentMode, AgentResponse, AgentState, ChatTurn } from "@/lib/agent/types";

export type ChatMsg = {
  id: string;
  role: "user" | "assistant";
  text: string;
  cards?: AgentCard[];
  mode?: AgentMode;
  model?: string;
  error?: boolean;
  /** per-card outcome so a paid/cancelled card can't be clicked twice */
  done?: Record<number, "paid" | "cancelled">;
};

type Store = { open: boolean; busy: boolean; messages: ChatMsg[]; agentState: AgentState; hydrated: boolean };

const KEY = "skymate-agent-v1";
const EMPTY: Store = { open: false, busy: false, messages: [], agentState: {}, hydrated: false };
let store: Store = EMPTY;
const listeners = new Set<() => void>();
let executor: ((actions: AgentAction[]) => void) | null = null;

function emit() {
  for (const l of listeners) l();
  if (typeof window !== "undefined" && store.hydrated) {
    try {
      sessionStorage.setItem(KEY, JSON.stringify({ open: store.open, messages: store.messages.slice(-40), agentState: store.agentState }));
    } catch {
      /* storage full / disabled: chat still works */
    }
  }
}
function set(patch: Partial<Store>) {
  store = { ...store, ...patch };
  emit();
}

export function hydrateAgent() {
  if (store.hydrated) return;
  let saved: Partial<Store> = {};
  try {
    saved = JSON.parse(sessionStorage.getItem(KEY) ?? "{}");
  } catch {
    /* ignore */
  }
  store = { ...EMPTY, open: !!saved.open, messages: Array.isArray(saved.messages) ? saved.messages : [], agentState: saved.agentState ?? {}, hydrated: true };
  emit();
}

const uid = () => Math.random().toString(36).slice(2, 10);

export function registerAgentExecutor(fn: (actions: AgentAction[]) => void) {
  executor = fn;
  return () => {
    if (executor === fn) executor = null;
  };
}

export function setAgentOpen(open: boolean) {
  set({ open });
}

export function newChat() {
  set({ messages: [], agentState: {}, busy: false });
}

export function pushAssistant(msg: Omit<ChatMsg, "id" | "role">) {
  set({ messages: [...store.messages, { id: uid(), role: "assistant", ...msg }] });
}

export function updateAgentState(patch: Partial<AgentState>) {
  set({ agentState: { ...store.agentState, ...patch } });
}

export function markCard(msgId: string, index: number, outcome: "paid" | "cancelled") {
  set({ messages: store.messages.map((m) => (m.id === msgId ? { ...m, done: { ...m.done, [index]: outcome } } : m)) });
}

export async function sendAgentMessage(text: string) {
  const message = text.trim();
  if (!message || store.busy) return;
  const history: ChatTurn[] = store.messages.filter((m) => !m.error && m.text).slice(-10).map((m) => ({ role: m.role, text: m.text }));
  set({ busy: true, open: true, messages: [...store.messages, { id: uid(), role: "user", text: message }] });
  try {
    const res = await fetch("/api/agent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, history, state: store.agentState }),
    });
    const data = (await res.json().catch(() => ({}))) as Partial<AgentResponse> & { error?: string };
    if (!res.ok) {
      pushAssistant({ text: data.error ?? "Something went wrong. Please try again.", error: true });
      return;
    }
    set({ agentState: data.state ?? store.agentState });
    pushAssistant({ text: data.text ?? "", cards: data.cards ?? [], mode: data.mode, model: data.model });
    if (data.actions?.length) executor?.(data.actions);
  } catch {
    pushAssistant({ text: "I can't reach the server right now. Check your connection and try again.", error: true });
  } finally {
    set({ busy: false });
  }
}

/** Open the panel, optionally sending a message straight away. */
export function openAgent(prompt?: string) {
  set({ open: true });
  if (prompt) void sendAgentMessage(prompt);
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export function useAgentStore() {
  return useSyncExternalStore(
    subscribe,
    () => store,
    () => EMPTY
  );
}
