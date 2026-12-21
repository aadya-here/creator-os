import { notFound } from "next/navigation";
import { InvoiceBuilder } from "@/components/app/invoice-builder";
import { addDays, todayIST } from "@/lib/app/dates";
import { creatorName, dealPage } from "@/lib/demo/creator";

const WS = { legal_name: creatorName, address: "C-12, Vaishali Nagar, Jaipur 302021", gstin: "08ABCPR1234F1Z5", upi_id: "riya.sharma@okaxis" };

export default async function DemoInvoice({ params }: { params: Promise<{ id: string }> }) {
  const p = dealPage((await params).id);
  if (!p) notFound();
  const today = todayIST();
  return (
    <InvoiceBuilder
      dealId={p.deal.id}
      brandPhone={p.brand.phone}
      brandMissingAddress={!p.brand.billing_address}
      dealTotalPaise={Number(p.deal.value_paise)}
      deliverables={p.deliverables.map((d) => ({ type: d.type, title: d.title ?? "" }))}
      today={today}
      dueDefault={addDays(today, p.deal.payment_terms_days)}
      business={WS}
      hasPhone
      existing={null}
      previewBase={{ creator: creatorName, ws: { address: WS.address, gstin: WS.gstin, upi_id: WS.upi_id }, brand: { name: p.brand.name, billing_address: p.brand.billing_address, gstin: p.brand.gstin } }}
    />
  );
}
