/**
 * Shared contract between POST /api/agent and the chat panel.
 * Pure types/constants: safe to import on the client.
 */
import type { Flight, FlightBadge } from "../flights";
import type { Fare } from "../pricing";
import type { PassengerField, ContactField } from "../validation";
import type { Cabin } from "../format";

export type AgentMode = "gemini" | "offline";

/** Conversation memory the client keeps in sessionStorage and sends back each turn. */
export type AgentState = {
  lastSearch?: { from: string; to: string; date: string; pax: number; cabin: Cabin; maxPrice?: number; timeOfDay?: string; nonStopOnly?: boolean };
  /** flight ids in the order the cards were shown (1st, 2nd, 3rd) */
  shownFlightIds?: string[];
  /** booking in progress (start_booking → prepare_payment) */
  draft?: { flightId: string; travellerIds: string[] };
  /** last PNR the agent booked / tracked / talked about */
  lastPnr?: string;
  /** search waiting for a destination ("Where to?") */
  pending?: { from?: string; date?: string; pax?: number; maxPrice?: number; timeOfDay?: string; cabin?: Cabin; nonStopOnly?: boolean };
};

export type ChatTurn = { role: "user" | "assistant"; text: string };

// ---------- cards ----------
export type FlightsCard = {
  type: "flights";
  title: string;
  subtitle?: string;
  pax: number;
  searchUrl: string;
  totalMatches: number;
  options: Array<{ flight: Flight; badges: FlightBadge[] }>;
};

export type ConfirmPaymentCard = {
  type: "confirm_payment";
  flight: Flight;
  travellers: Array<{ id: string; name: string }>;
  seats: string[];
  fare: Fare;
  cashback: number;
  balance: number;
  bookUrl: string;
};

export type WalletCard = {
  type: "wallet";
  balance: number;
  cashbackNet: number;
  transactions: Array<{ id: string; type: string; amount: number; createdAt: string; method: string | null; pnr: string | null; route: string | null }>;
};

export type TripsCard = {
  type: "trips";
  trips: Array<{ pnr: string; status: "UPCOMING" | "COMPLETED" | "CANCELLED"; from: string; to: string; date: string; departTime: string; flightNumber: string; airline: string; amount: number; pax: number }>;
};

export type ConfirmCancelCard = {
  type: "confirm_cancel";
  pnr: string;
  flight: Flight;
  refund: number;
  cashbackReversal: number;
};

export type TrackingCard = {
  type: "tracking";
  flight: Flight;
  pnr: string | null;
  cancelled: boolean;
  url: string;
};

export type BookedCard = { type: "booked"; pnr: string; route: string; amount: number; cashback: number };

export type AgentCard = FlightsCard | ConfirmPaymentCard | WalletCard | TripsCard | ConfirmCancelCard | TrackingCard | BookedCard;

// ---------- client actions ----------
export type AgentAction =
  | { type: "navigate"; url: string }
  | {
      type: "fillBookingForm";
      travellerIndex: number;
      travellerId: string;
      fields: Partial<Record<PassengerField, string>>;
      contact?: Partial<Record<ContactField, string>>;
    }
  | { type: "openAddMoney"; amount: number }
  | { type: "refreshWallet" };

export type AgentResponse = {
  text: string;
  cards: AgentCard[];
  actions: AgentAction[];
  mode: AgentMode;
  model?: string;
  state: AgentState;
};

export const AGENT_SUGGESTIONS = [
  "Cheapest flight Delhi to Goa this Friday",
  "Book Bangalore to Mumbai tomorrow morning for me",
  "What's my wallet balance?",
  "Track my upcoming flight",
  "Cancel my last booking",
];
