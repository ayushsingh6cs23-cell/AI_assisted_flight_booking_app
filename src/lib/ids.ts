import { randomBytes, randomUUID } from "node:crypto";

export const newId = () => randomUUID();

// No 0/O/1/I to keep PNRs readable
const PNR_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function newPnr() {
  const bytes = randomBytes(6);
  return Array.from(bytes, (b) => PNR_ALPHABET[b % PNR_ALPHABET.length]).join("");
}

export function newTxnRef(prefix = "TXN") {
  return `${prefix}${Date.now().toString(36).toUpperCase()}${randomBytes(2).toString("hex").toUpperCase()}`;
}
