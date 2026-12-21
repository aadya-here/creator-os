export type Deliverable = {
  id: string; type: string; title: string | null; stage_id: string | null; due_date: string | null; shoot_date: string | null; revision_count: number;
  script_text: string | null; script_url: string | null; raw_url: string | null; draft_url: string | null; post_url: string | null;
  /** What the brand asked to change, newest first (deliverable_revisions). */
  revisions?: Revision[];
};
export type Revision = { id: string; note: string; created_at: string };
/** A day the creator blocked on the calendar ("no shoots"). */
export type Block = { date: string; note: string | null };
export type Brand = { id: string; name: string; contact_name: string | null; phone: string | null; email: string | null; gstin: string | null; billing_address: string | null; notes: string | null };
export type EventRow = { id: number; deliverable_id: string | null; to_stage_id: string | null; skipped_gate: boolean; gate_resolved_at: string | null; at: string };
export type ContractRow = { id: string; status: string; share_token: string; sent_at: string | null; viewed_at: string | null; created_at: string };
export type InvoiceRow = { id: string; number: string | null; status: string; due_date: string | null; total_paise: number; tds_paise: number; share_token: string; created_at: string; paid_paise: number };
export type DealRow = { id: string; brand_id: string; title: string | null; value_paise: number; status: string; payment_terms_days: number; notes: string | null; archived_at: string | null; stage_id: string };
