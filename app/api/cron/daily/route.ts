import { addDays, daysBetween, todayIST } from "@/lib/app/dates";
import { formatPaise } from "@/lib/app/money";
import { notify, prefOn } from "@/lib/app/push";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Runs every morning (see vercel.json). Reminders go by push and in-app only; Kolabo sends no WhatsApp. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });

  const admin = createAdminClient();
  const today = todayIST();
  const tomorrow = addDays(today, 1);
  const sent = { overdue: 0, deadline: 0, digest: 0 };

  const { data: ws } = await admin.from("workspaces").select("id, created_by");
  for (const w of ws ?? []) {
    if (!w.created_by) continue;
    const { data: deals } = await admin.from("deals").select("id, brands(name)").eq("owner_workspace_id", w.id).eq("status", "active");
    const dealIds = (deals ?? []).map((d) => d.id);
    const brandOf = (id: string) => ((deals ?? []).find((d) => d.id === id)?.brands as unknown as { name: string } | null)?.name ?? "";
    if (!dealIds.length) continue;

    // Overdue nudges at 7, 15 and 30 days past due
    if (await prefOn(w.id, "overdue")) {
      const { data: invs } = await admin.from("invoices").select("id, deal_id, number, due_date, total_paise, tds_paise").in("deal_id", dealIds).in("status", ["sent", "viewed"]).not("due_date", "is", null);
      for (const i of invs ?? []) {
        const late = daysBetween(i.due_date!, today);
        if (![7, 15, 30].includes(late)) continue;
        await notify(w.created_by, { kind: "overdue", title: `${brandOf(i.deal_id)} · ${formatPaise(Number(i.total_paise) - Number(i.tds_paise))}`, body: `${i.number} is ${late} days late. A gentle nudge may help.`, url: `/app/deals/${i.deal_id}` });
        sent.overdue++;
      }
    }

    // Deliverables due tomorrow
    if (await prefOn(w.id, "deadline")) {
      const { data: dl } = await admin.from("deliverables").select("deal_id, type, title").in("deal_id", dealIds).eq("due_date", tomorrow);
      for (const d of dl ?? []) {
        await notify(w.created_by, { kind: "deadline", title: `${brandOf(d.deal_id)}: due tomorrow`, body: d.title || d.type, url: `/app/deals/${d.deal_id}` });
        sent.deadline++;
      }
    }

    // One morning line: what's due today and what's waiting for money
    if (await prefOn(w.id, "digest")) {
      const { data: due } = await admin.from("deliverables").select("id").in("deal_id", dealIds).eq("due_date", today);
      const { data: open } = await admin.from("invoices").select("total_paise, tds_paise").in("deal_id", dealIds).in("status", ["sent", "viewed"]);
      const waiting = (open ?? []).reduce((n, i) => n + Number(i.total_paise) - Number(i.tds_paise), 0);
      if ((due?.length ?? 0) > 0 || waiting > 0) {
        await notify(w.created_by, { kind: "digest", title: "Good morning", body: `${due?.length ?? 0} due today · ${formatPaise(waiting)} yet to come`, url: "/app" }, { push: true });
        sent.digest++;
      }
    }
  }
  return Response.json({ ok: true, ...sent });
}
