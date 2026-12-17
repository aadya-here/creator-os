import { IncomeView, type IncomeData } from "@/components/app/income";
import { addDays, financialYear, fyBounds, todayIST } from "@/lib/app/dates";
import { getViewer } from "@/lib/app/session";
import { summarize, yearsWithData } from "@/lib/app/tax";
import { loadTaxData } from "@/lib/app/tax-data";

export default async function IncomePage() {
  const viewer = await getViewer();
  if (!viewer) return null;
  const { supabase } = viewer;
  const today = todayIST();
  const fy = financialYear(today);
  const { from, to } = fyBounds(fy);
  const [{ data: pays }, { data: invs }, { data: board }, tax] = await Promise.all([
    supabase.from("payments").select("amount_paise, received_on, invoices!inner(deal_id, deals!inner(brands(name)))").gte("received_on", addDays(today, -400)),
    supabase.from("invoices").select("id, status, total_paise, tds_paise, due_date").in("status", ["sent", "viewed", "paid"]),
    supabase.from("deal_board").select("value_paise, stage_key").eq("status", "active"),
    loadTaxData(supabase, viewer.workspaceId),
  ]);
  const key = today.slice(0, 7);
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(`${today.slice(0, 7)}-15T12:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() - (5 - i));
    return { key: d.toISOString().slice(0, 7), paise: 0 };
  });
  const brandTotals = new Map<string, number>();
  let thisMonth = 0;
  for (const p of pays ?? []) {
    const amt = Number(p.amount_paise);
    const m = months.find((x) => x.key === p.received_on.slice(0, 7));
    if (m) m.paise += amt;
    if (p.received_on.slice(0, 7) === key) thisMonth += amt;
    if (p.received_on >= from && p.received_on <= to) {
      const name = ((p.invoices as unknown as { deals: { brands: { name: string } | null } }).deals.brands?.name) ?? "";
      brandTotals.set(name, (brandTotals.get(name) ?? 0) + amt);
    }
  }
  const open = (invs ?? []).filter((i) => i.status === "sent" || i.status === "viewed");
  const owed = (i: { total_paise: number | string; tds_paise: number | string }) => Number(i.total_paise) - Number(i.tds_paise);
  const data: IncomeData = {
    thisMonth,
    toCome: open.reduce((n, i) => n + owed(i), 0),
    overdue: open.filter((i) => i.due_date && i.due_date < today).reduce((n, i) => n + owed(i), 0),
    pipeline: (board ?? []).filter((b) => b.stage_key !== "payment_received" && b.stage_key !== "invoice_raised").reduce((n, b) => n + Number(b.value_paise), 0),
    months,
    brands: [...brandTotals].map(([name, paise]) => ({ name, paise })).sort((a, b) => b.paise - a.paise).slice(0, 8),
    tax: yearsWithData(fy, tax.invoices, tax.payments).map((y) => summarize(y, tax.invoices, tax.payments)),
  };
  return <IncomeView d={data} />;
}
