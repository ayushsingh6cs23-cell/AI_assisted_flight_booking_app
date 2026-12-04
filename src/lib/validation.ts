/** Booking form validation, shared by the client (inline errors) and the server. */
import { todayISO } from "./format";

export type Gender = "MALE" | "FEMALE" | "OTHER";

export type PassengerInput = {
  firstName: string;
  lastName: string;
  dob: string; // YYYY-MM-DD
  gender: Gender | "";
  email: string;
  phone: string;
  passport: string;
};

export type ContactInput = { email: string; phone: string };

export const PASSENGER_FIELDS = ["firstName", "lastName", "dob", "gender", "email", "phone", "passport"] as const;
export type PassengerField = (typeof PASSENGER_FIELDS)[number];
export const CONTACT_FIELDS = ["email", "phone"] as const;
export type ContactField = (typeof CONTACT_FIELDS)[number];

/** Saved traveller → booking-form passenger fields (shared by the autofill store and the agent). */
export function travellerFields(
  t: { firstName: string; lastName: string; dob: string; gender: string; email: string; phone: string; passport?: string | null },
  opts: { includePassport?: boolean } = {}
): Partial<Record<PassengerField, string>> {
  const fields: Partial<Record<PassengerField, string>> = {
    firstName: t.firstName,
    lastName: t.lastName === "-" ? "" : t.lastName,
    dob: t.dob,
    gender: t.gender === "MALE" || t.gender === "FEMALE" || t.gender === "OTHER" ? t.gender : "",
    email: t.email,
    phone: t.phone,
  };
  if (opts.includePassport !== false && t.passport) fields.passport = t.passport;
  return fields;
}

export const emptyPassenger = (): PassengerInput => ({ firstName: "", lastName: "", dob: "", gender: "", email: "", phone: "", passport: "" });

const NAME_RE = /^[A-Za-z][A-Za-z .'-]{0,39}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PASSPORT_RE = /^[A-Z][0-9A-Z]{6,8}$/;

/** Accepts 9876543210, +91 98765 43210, 098765-43210 → "9876543210" */
export function normalizePhone(p: string) {
  const digits = p.replace(/\D/g, "");
  return digits.length > 10 ? digits.slice(-10) : digits;
}

export function validateEmail(v: string) {
  if (!v.trim()) return "Email is required";
  if (!EMAIL_RE.test(v.trim())) return "Enter a valid email, e.g. name@example.com";
  return null;
}

export function validatePhone(v: string) {
  if (!v.trim()) return "Mobile number is required";
  const d = normalizePhone(v);
  if (!/^[6-9]\d{9}$/.test(d)) return "Enter a 10-digit Indian mobile number";
  return null;
}

export function validatePassenger(p: PassengerInput, opts: { international: boolean }): Partial<Record<PassengerField, string>> {
  const e: Partial<Record<PassengerField, string>> = {};
  if (!p.firstName.trim()) e.firstName = "First name is required";
  else if (!NAME_RE.test(p.firstName.trim())) e.firstName = "Use letters only (as on ID)";
  if (!p.lastName.trim()) e.lastName = "Last name is required";
  else if (!NAME_RE.test(p.lastName.trim())) e.lastName = "Use letters only (as on ID)";

  if (!p.dob) e.dob = "Date of birth is required";
  else if (!/^\d{4}-\d{2}-\d{2}$/.test(p.dob) || isNaN(new Date(p.dob).getTime())) e.dob = "Enter a valid date";
  else if (p.dob >= todayISO()) e.dob = "Date of birth must be in the past";
  else if (Number(p.dob.slice(0, 4)) < new Date().getFullYear() - 110) e.dob = "Please check the year";

  if (!p.gender) e.gender = "Select a gender";
  const em = validateEmail(p.email);
  if (em) e.email = em;
  const ph = validatePhone(p.phone);
  if (ph) e.phone = ph;

  if (opts.international) {
    if (!p.passport.trim()) e.passport = "Passport number is required for international flights";
    else if (!PASSPORT_RE.test(p.passport.trim().toUpperCase())) e.passport = "Passport should look like P1234567";
  } else if (p.passport.trim() && !PASSPORT_RE.test(p.passport.trim().toUpperCase())) {
    e.passport = "Passport should look like P1234567";
  }
  return e;
}

export function validateContact(c: ContactInput): Partial<Record<ContactField, string>> {
  const e: Partial<Record<ContactField, string>> = {};
  const em = validateEmail(c.email);
  if (em) e.email = em;
  const ph = validatePhone(c.phone);
  if (ph) e.phone = ph;
  return e;
}
