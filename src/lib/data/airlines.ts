export type Airline = {
  code: string; // IATA designator used in flight numbers, e.g. "6E"
  name: string;
  initials: string; // shown in the circular badge (no real logos)
  color: string; // brand-ish colour for the badge
  textColor: string;
  /** price multiplier relative to the market average */
  factor: number;
  international: boolean; // flies international routes
  domestic: boolean; // flies domestic routes
  aircraft: string[];
  baggageKg: number;
};

export const AIRLINES: Airline[] = [
  { code: "6E", name: "IndiGo", initials: "6E", color: "#1B1F6B", textColor: "#ffffff", factor: 0.95, international: true, domestic: true, aircraft: ["A320neo", "A321neo", "ATR 72"], baggageKg: 15 },
  { code: "AI", name: "Air India", initials: "AI", color: "#C8102E", textColor: "#ffffff", factor: 1.12, international: true, domestic: true, aircraft: ["A320neo", "A350-900", "B787-8"], baggageKg: 25 },
  { code: "QP", name: "Akasa Air", initials: "QP", color: "#FF6B00", textColor: "#ffffff", factor: 0.92, international: false, domestic: true, aircraft: ["B737 MAX 8"], baggageKg: 15 },
  { code: "SG", name: "SpiceJet", initials: "SG", color: "#E31E24", textColor: "#ffffff", factor: 0.88, international: false, domestic: true, aircraft: ["B737-800", "Q400"], baggageKg: 15 },
  { code: "IX", name: "Air India Express", initials: "IX", color: "#E5531A", textColor: "#ffffff", factor: 0.9, international: true, domestic: true, aircraft: ["B737 MAX 8"], baggageKg: 15 },
  { code: "EK", name: "Emirates", initials: "EK", color: "#D71921", textColor: "#ffffff", factor: 1.3, international: true, domestic: false, aircraft: ["B777-300ER", "A380-800"], baggageKg: 30 },
  { code: "SQ", name: "Singapore Airlines", initials: "SQ", color: "#F3A900", textColor: "#05203C", factor: 1.35, international: true, domestic: false, aircraft: ["A350-900", "B787-10"], baggageKg: 30 },
  { code: "QR", name: "Qatar Airways", initials: "QR", color: "#5C0632", textColor: "#ffffff", factor: 1.28, international: true, domestic: false, aircraft: ["B787-9", "A350-1000"], baggageKg: 30 },
];

const BY_CODE = new Map(AIRLINES.map((a) => [a.code, a]));

export function getAirline(code: string): Airline {
  return BY_CODE.get(code) ?? AIRLINES[0];
}
