"use client";

import { type BrandPatch } from "@/app/app/_actions/deals";
import { Field, Notice, useRun, useT } from "../ui";
import type { Brand } from "./types";
import { useActions } from "./actions";

/** Brand contact details. Each field saves when you leave it. */
export function BrandForm({ brand, withName = false }: { brand: Brand; withName?: boolean }) {
  const { updateBrand } = useActions();
  const { t } = useT();
  const { run, error } = useRun();
  const save = (k: keyof BrandPatch) => (v: string) => run(() => updateBrand(brand.id, { [k]: v }));
  return (
    <div className="space-y-4">
      {withName && <Field label={t.brand.name} value={brand.name} onCommit={save("name")} />}
      <Field label={t.brand.contact} value={brand.contact_name ?? ""} onCommit={save("contact_name")} />
      <Field label={t.brand.phone} value={brand.phone ?? ""} onCommit={save("phone")} inputMode="tel" placeholder="98765 43210" hint={t.brand.phoneHint} />
      <Field label={t.brand.email} value={brand.email ?? ""} onCommit={save("email")} inputMode="email" />
      <Field label={t.brand.gstin} value={brand.gstin ?? ""} onCommit={save("gstin")} />
      <Field label={t.brand.address} value={brand.billing_address ?? ""} onCommit={save("billing_address")} multiline />
      {withName && <Field label={t.brand.notes} value={brand.notes ?? ""} onCommit={save("notes")} multiline />}
      <Notice>{error}</Notice>
    </div>
  );
}
