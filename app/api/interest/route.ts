// Waitlist / demo / brand-interest submissions.
// Until there's a database table, submissions are forwarded to WAITLIST_WEBHOOK_URL
// (e.g. a Google Sheets Apps Script, Zapier or Make webhook). Without it they are only logged.

const PHONE_RE = /^[6-9]\d{9}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const str = (v: unknown, max = 120) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return Response.json({ ok: false, error: "bad_json" }, { status: 400 });
  }

  const kind = str(body.kind, 10);
  let entry: Record<string, string>;
  if (kind === "creator") {
    entry = { name: str(body.name), handle: str(body.handle, 60).replace(/^@/, ""), phone: str(body.phone, 10), language: str(body.language, 2) };
    if (!entry.name || !entry.handle || !PHONE_RE.test(entry.phone)) return bad();
  } else if (kind === "agency") {
    entry = { name: str(body.name), agency: str(body.agency), phone: str(body.phone, 10), roster: str(body.roster, 10) };
    if (!entry.name || !entry.agency || !PHONE_RE.test(entry.phone)) return bad();
  } else if (kind === "brand") {
    entry = { email: str(body.email, 200), brand: str(body.brand), volume: str(body.volume, 10) };
    if (!EMAIL_RE.test(entry.email) || !entry.brand) return bad();
  } else {
    return bad();
  }

  const record = { kind, ...entry, at: new Date().toISOString() };
  const hook = process.env.WAITLIST_WEBHOOK_URL;
  if (hook) {
    const res = await fetch(hook, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(record) }).catch(() => null);
    if (!res?.ok) return Response.json({ ok: false, error: "upstream" }, { status: 502 });
  } else {
    console.log("[interest] WAITLIST_WEBHOOK_URL not set; submission not stored:", record.kind, record.at);
  }
  return Response.json({ ok: true });
}

function bad() {
  return Response.json({ ok: false, error: "invalid" }, { status: 400 });
}
