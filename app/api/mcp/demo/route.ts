/**
 * MCP server for the AI assistant in /demo (AI Connect calls it from the visitor's browser).
 * Read-only tools over the sample creator data in lib/demo; no session, no database, nothing personal.
 */
import { createMcpHandler, McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { brandPaySpeed, listDeals, moneySummary, schedule, taxSummary, unpaidInvoices } from "@/lib/demo/assistant";

const json = (data: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(data) }] });
const readOnly = { readOnlyHint: true, openWorldHint: false };

function server() {
  const s = new McpServer({ name: "kolabo-demo", version: "1.0.0" });
  s.registerTool("list_deals", {
    title: "Deals", annotations: readOnly,
    description: "Active brand deals with amount, stage, next due date, whether it is overdue, approved deliverables and missing details. Optional stage filter by name or part of it: Initiation, Finalised, Awaiting product & script, Shot, Draft compiled, Approved by brand, Invoice raised, Payment received.",
    inputSchema: z.object({ stage: z.string().max(40).optional() }),
  }, async ({ stage }) => json(listDeals(stage)));
  s.registerTool("money_summary", {
    title: "Money", annotations: readOnly,
    description: "Received this month, still to come, overdue, value of active deals, last 6 months, top brands this year, and free invoices left.",
    inputSchema: z.object({}),
  }, async () => json(moneySummary()));
  s.registerTool("unpaid_invoices", {
    title: "Unpaid invoices", annotations: readOnly,
    description: "Sent invoices not yet paid, overdue first: brand, amount still owed after TDS, due date, days late, and whether the brand has opened it.",
    inputSchema: z.object({}),
  }, async () => json(unpaidInvoices()));
  s.registerTool("brand_pay_speed", {
    title: "Brand pay speed", annotations: readOnly,
    description: "For each brand: deals, total billed, usual days to pay, and whether it pays fast or late.",
    inputSchema: z.object({}),
  }, async () => json(brandPaySpeed()));
  s.registerTool("tax_summary", {
    title: "Tax summary", annotations: readOnly,
    description: "Invoiced amount, GST, TDS and money received per quarter for an Indian financial year (April to March). Omit fy for the current year.",
    inputSchema: z.object({ fy: z.string().regex(/^\d{4}-\d{2}$/).optional().describe('Financial year like "2026-27"') }),
  }, async ({ fy }) => json(taxSummary(fy)));
  s.registerTool("schedule", {
    title: "Schedule", annotations: readOnly,
    description: "Shoots, content due dates, payment due dates and blocked days between two dates (YYYY-MM-DD). Defaults to the next 14 days.",
    inputSchema: z.object({ from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(), to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional() }),
  }, async ({ from, to }) => json(schedule(from, to)));
  return s;
}

const handler = createMcpHandler(server);
const serve = (req: Request) => handler.fetch(req);
export { serve as GET, serve as POST, serve as DELETE };
