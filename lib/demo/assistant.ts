/**
 * Read-only answers about the demo creator's sample data, for the AI assistant in /demo (served as MCP
 * tools at /api/mcp/demo). Nothing here touches the database: it only reads lib/demo/creator.ts.
 */
import { appCopy } from "@/lib/app/copy";
import { todayIST } from "@/lib/app/dates";
import { formatPaise } from "@/lib/app/money";
import { isFy } from "@/lib/app/tax";
import { blocks, board, brandRows, calendarItems, demoData, income, plan, stages } from "./creator";

const stageLabel = (key: string | null) => (key ? (appCopy.en.stages as Record<string, string>)[key] ?? key : "");
const rupees = (paise: number) => formatPaise(paise);

/** Active deals, optionally only one stage (by key or by its English name). */
export function listDeals(stage?: string) {
  const want = stage?.trim().toLowerCase();
  const key = want ? stages.find((s) => s.key === want || stageLabel(s.key).toLowerCase().includes(want))?.key : undefined;
  if (want && !key) return { error: `Unknown stage "${stage}". Stages: ${stages.map((s) => stageLabel(s.key)).join(", ")}` };
  const today = todayIST();
  const deals = board()
    .filter((d) => !key || d.stage_key === key)
    .map((d) => ({
      id: d.id,
      brand: d.brand_name,
      amount: rupees(d.value_paise),
      stage: stageLabel(d.stage_key),
      next_due: d.next_due_date,
      overdue: !!d.next_due_date && d.next_due_date < today,
      deliverables_approved: `${d.deliverables_approved}/${d.deliverables_total}`,
      missing_details: d.missing_info,
      link: `/demo/creator/deals/${d.id}`,
    }));
  return { today, count: deals.length, total: rupees(board().filter((d) => !key || d.stage_key === key).reduce((n, d) => n + d.value_paise, 0)), deals };
}

/** Money in, money still to come, overdue, and the free-invoice count. */
export function moneySummary() {
  const d = income();
  return {
    received_this_month: rupees(d.thisMonth),
    still_to_come: rupees(d.toCome),
    overdue: rupees(d.overdue),
    in_active_deals: rupees(d.pipeline),
    last_6_months: d.months.map((m) => ({ month: m.key, received: rupees(m.paise) })),
    top_brands_this_year: d.brands.map((b) => ({ brand: b.name, received: rupees(b.paise) })),
    free_invoices_left: `${(plan.invoiceLimit ?? 10) - (plan.invoicesUsed ?? 0)} of ${plan.invoiceLimit}`,
  };
}

/** Sent invoices that aren't fully paid, overdue ones first, with what's still owed after TDS. */
export function unpaidInvoices() {
  const { deals, invoices } = demoData();
  const today = todayIST();
  const rows = invoices
    .filter((i) => i.status === "sent" || i.status === "viewed")
    .map((i) => {
      const deal = deals.find((d) => d.id === i.deal_id)!;
      const owed = i.total_paise - i.tds_paise - i.paid_paise;
      const late = !!i.due_date && i.due_date < today;
      return {
        number: i.number, brand: demoData().brands.find((b) => b.id === deal.brand_id)?.name ?? "", owed: rupees(owed),
        due: i.due_date, overdue: late, days_late: late ? Math.round((Date.parse(today) - Date.parse(i.due_date!)) / 864e5) : 0,
        seen_by_brand: i.status === "viewed", link: `/demo/creator/deals/${deal.id}`,
      };
    })
    .sort((a, b) => Number(b.overdue) - Number(a.overdue) || b.days_late - a.days_late);
  return { today, count: rows.length, invoices: rows };
}

/** How fast each brand pays, and which are fast or late. */
export function brandPaySpeed() {
  return {
    rule: "Pays fast: 20 days or less on average. Pays late: an overdue invoice now, or over 45 days on average.",
    brands: brandRows().map((b) => ({
      brand: b.name, deals: b.deals, billed: rupees(b.billed),
      usual_days_to_pay: b.avgDays, verdict: b.speed === "fast" ? "pays fast" : b.speed === "late" ? "pays late" : "no clear pattern yet",
    })),
  };
}

/** Tax summary for a financial year ("2026-27"); defaults to the current one. */
export function taxSummary(fy?: string) {
  const years = income().tax;
  if (fy && !isFy(fy)) return { error: `Use a financial year like "${years[0]?.fy}".` };
  const y = fy ? years.find((x) => x.fy === fy) : years[0];
  if (!y) return { error: `No data for FY ${fy}. Years with data: ${years.map((x) => x.fy).join(", ")}` };
  const q = (x: (typeof y.quarters)[number]) => ({ invoiced_before_gst: rupees(x.invoiced), gst: rupees(x.gst), tds: rupees(x.tds), received: rupees(x.received) });
  return {
    financial_year: y.fy,
    note: "For an accountant. Not tax advice.",
    total: q(y.total),
    quarters: y.quarters.map((x, i) => ({ quarter: `Q${i + 1} ${["Apr–Jun", "Jul–Sep", "Oct–Dec", "Jan–Mar"][i]}`, ...q(x) })),
    invoices: y.invoices.length,
    other_years: years.map((x) => x.fy).filter((x) => x !== y.fy),
  };
}

/** Shoots, due dates, payment due dates and blocked days between two dates (default: the next 14 days). */
export function schedule(from?: string, to?: string) {
  const iso = /^\d{4}-\d{2}-\d{2}$/;
  const start = from && iso.test(from) ? from : todayIST();
  const end = to && iso.test(to) ? to : new Date(Date.parse(start) + 14 * 864e5).toISOString().slice(0, 10);
  if (end < start) return { error: "`to` is before `from`." };
  const blocked = blocks().filter((b) => b.date >= start && b.date <= end);
  const items = calendarItems()
    .filter((i) => i.date >= start && i.date <= end)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((i) => ({
      date: i.date, brand: i.brand, what: i.kind === "shoot" ? "Shoot" : i.kind === "due" ? "Content due" : "Payment due", item: i.label,
      on_blocked_day: blocked.some((b) => b.date === i.date), link: `/demo/creator/deals/${i.dealId}`,
    }));
  return { from: start, to: end, blocked_days: blocked, items };
}
