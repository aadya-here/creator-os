import { renderToBuffer } from "@react-pdf/renderer";
import type { Clauses } from "@/lib/app/contract";
import { contractDoc, isToken } from "@/lib/app/data";
import { ContractPdf } from "@/lib/app/pdf";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!isToken(token)) return new Response("Not found", { status: 404 });
  const doc = await contractDoc(createAdminClient(), { token });
  if (!doc) return new Response("Not found", { status: 404 });
  const pdf = await renderToBuffer(<ContractPdf c={doc.contract.clauses as Clauses} creator={doc.creator} />);
  return new Response(new Uint8Array(pdf), { headers: { "content-type": "application/pdf", "content-disposition": 'inline; filename="contract.pdf"', "cache-control": "private, no-store", "x-robots-tag": "noindex" } });
}
