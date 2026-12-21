/** Stage rules (PRD §6.2). Pure functions, shared by server actions and the browser. */
export type StageRow = {
  id: string;
  key: string | null;
  custom_name: string | null;
  position: number;
  level: "deal" | "deliverable";
  gate_field: string | null;
  is_hidden: boolean;
};

export type GateKind = "deliverables" | "contract" | "script" | "raw" | "draft" | "post" | "payment";
const GATE_BY_FIELD: Record<string, GateKind> = {
  amount_deliverables: "deliverables",
  contract: "contract",
  script: "script",
  raw_url: "raw",
  draft_url: "draft",
  post_url: "post",
  payment: "payment",
};
export const gateOf = (s: StageRow): GateKind | null => (s.gate_field ? (GATE_BY_FIELD[s.gate_field] ?? null) : null);

export const REQUIRED_KEYS = ["initiation", "approved", "payment_received"]; // can't be hidden
export const DEFAULT_ORDER = ["initiation", "finalised", "awaiting_script", "shot", "draft", "approved", "invoice_raised", "payment_received"];

export const stageName = (labels: Record<string, string>, s: Pick<StageRow, "key" | "custom_name">) =>
  s.custom_name || (s.key ? labels[s.key] : "") || "";

/** The visible stages in three phases: before work starts, per-deliverable work, after approval. */
export function sequence(all: StageRow[]) {
  const vis = all.filter((s) => !s.is_hidden).sort((a, b) => a.position - b.position);
  const work = vis.filter((s) => s.level === "deliverable");
  const first = work[0]?.position ?? Infinity;
  const last = work[work.length - 1]?.position ?? -Infinity;
  return {
    pre: vis.filter((s) => s.level === "deal" && s.position < first),
    work,
    post: vis.filter((s) => s.level === "deal" && s.position > last),
  };
}

export type Plan =
  | { type: "deal"; to: StageRow }
  | { type: "deliverables"; ids: string[]; to: StageRow }
  | { type: "done" };

/**
 * What "Move to next stage" does for a deal. `dealStageId` is the deal-level stage; deliverables carry their own.
 * Mirrors the deal_board view: once every deliverable has started, the earliest one decides the stage.
 */
export function planMove(all: StageRow[], dealStageId: string, deliverables: { id: string; stage_id: string | null }[]): Plan {
  const { pre, work, post } = sequence(all);
  const byId = new Map(all.map((s) => [s.id, s]));
  const dealStage = byId.get(dealStageId);
  if (!dealStage || !post.length) return { type: "done" };

  const nextOf = (list: StageRow[], pos: number) => list.find((s) => s.position > pos);

  if (dealStage.position >= post[0].position) {
    const next = nextOf(post, dealStage.position);
    return next ? { type: "deal", to: next } : { type: "done" };
  }

  const started = deliverables.length > 0 && deliverables.every((d) => d.stage_id);
  if (started && work.length) {
    const pos = (d: { stage_id: string | null }) => byId.get(d.stage_id!)?.position ?? 0;
    const earliest = Math.min(...deliverables.map(pos));
    const next = nextOf(work, earliest);
    if (next) return { type: "deliverables", ids: deliverables.filter((d) => pos(d) === earliest).map((d) => d.id), to: next };
    return { type: "deal", to: post[0] }; // everything approved
  }

  const idx = pre.findIndex((s) => s.id === dealStage.id);
  if (idx >= 0 && idx < pre.length - 1) return { type: "deal", to: pre[idx + 1] };
  // last pre-stage: start the deliverables, or skip ahead if there are none
  if (deliverables.length && work.length) return { type: "deliverables", ids: deliverables.filter((d) => !d.stage_id).map((d) => d.id), to: work[0] };
  return { type: "deal", to: post[0] };
}

/** Rough "next visible stage" used for the instant on-screen update and offline moves. */
export function predictNext(all: StageRow[], currentId: string): StageRow | null {
  const vis = all.filter((s) => !s.is_hidden).sort((a, b) => a.position - b.position);
  const i = vis.findIndex((s) => s.id === currentId);
  return i >= 0 && i < vis.length - 1 ? vis[i + 1] : null;
}
