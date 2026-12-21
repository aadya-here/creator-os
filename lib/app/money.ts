/** Money is stored as integer paise (PRD §5). The deal form takes whole rupees. */
const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
export const MAX_RUPEES = 100_000_000; // 10 crore: anything bigger is a typo

export const formatPaise = (paise: number) => `₹${inr.format(Math.round(paise / 100))}`;

/** Keeps digits only and adds Indian grouping as the person types: "125000" → "1,25,000". */
export function groupDigits(input: string) {
  const digits = input.replace(/\D/g, "").replace(/^0+/, "").slice(0, 9);
  return digits ? inr.format(Number(digits)) : "";
}

/** "1,25,000" → 12500000 paise, or null if it isn't a sensible amount. */
export function rupeesToPaise(input: unknown): number | null {
  if (typeof input !== "string" || !/^[\d,\s]+$/.test(input)) return null;
  const rupees = Number(input.replace(/\D/g, ""));
  return rupees > 0 && rupees <= MAX_RUPEES ? rupees * 100 : null;
}
