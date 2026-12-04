/** Fare maths shared by client (display) and server (authoritative charge). */
export const TAX_RATE = 0.12;
export const CONVENIENCE_FEE_PER_PAX = 199;
export const CASHBACK_RATE = 0.02;

export function fareBreakdown(pricePerPax: number, pax: number) {
  const base = pricePerPax * pax;
  const taxes = Math.round(base * TAX_RATE);
  const convenienceFee = CONVENIENCE_FEE_PER_PAX * pax;
  const total = base + taxes + convenienceFee;
  return { perPax: pricePerPax, pax, base, taxes, convenienceFee, discount: 0, total };
}
export type Fare = ReturnType<typeof fareBreakdown>;

export const cashbackFor = (total: number) => Math.round(total * CASHBACK_RATE);
