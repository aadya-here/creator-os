"use client";

import { useEffect } from "react";
import { markViewed } from "@/app/app/_actions/docs";

/** Records that the brand opened the page. Runs in the browser, so link-preview bots don't trigger it. */
export function ViewBeacon({ kind, token }: { kind: "invoice" | "contract"; token: string }) {
  useEffect(() => { void markViewed(kind, token).catch(() => {}); }, [kind, token]);
  return null;
}
