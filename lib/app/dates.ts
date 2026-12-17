/** Dates are plain YYYY-MM-DD strings in Indian time, so a deadline never shifts with the phone's timezone. */
const IST = "Asia/Kolkata";

export const todayIST = () => new Intl.DateTimeFormat("en-CA", { timeZone: IST }).format(new Date());

export function addDays(iso: string, n: number) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

/** Indian financial year, April to March: 2026-12-15 → "2026-27". */
export function financialYear(iso: string) {
  const [y, m] = iso.split("-").map(Number);
  const start = m >= 4 ? y : y - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, "0")}`;
}
export const fyBounds = (fy: string) => {
  const start = Number(fy.slice(0, 4));
  return { from: `${start}-04-01`, to: `${start + 1}-03-31` };
};

export const toIso = (ts: string) => new Intl.DateTimeFormat("en-CA", { timeZone: IST }).format(new Date(ts));

export function fmtDate(iso: string, locale = "en-IN", withYear = false) {
  return new Date(`${iso}T12:00:00`).toLocaleDateString(locale, { day: "numeric", month: "short", ...(withYear ? { year: "numeric" } : {}) });
}
export const fmtTime = (ts: string, locale = "en-IN") =>
  new Date(ts).toLocaleString(locale, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: IST });

export const monthKey = (iso: string) => iso.slice(0, 7);
