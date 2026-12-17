import "server-only";
import path from "node:path";
import { Document, Font, Image, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { contractSections, DISCLAIMER, type Clauses } from "./contract";
import { fmtDate } from "./dates";
import type { InvoiceData } from "./invoice-data";
import { formatPaise } from "./money";
import { palette } from "./palette";
import { QUARTER_MONTHS, type TaxSummary } from "./tax";

// Mukta carries both the ₹ sign and Devanagari, which the built-in PDF fonts don't
const fonts = path.join(process.cwd(), "assets/fonts");
Font.register({ family: "Mukta", fonts: [{ src: path.join(fonts, "Mukta-Regular.ttf") }, { src: path.join(fonts, "Mukta-Bold.ttf"), fontWeight: 700 }] });
Font.registerHyphenationCallback((w) => [w]);

const s = StyleSheet.create({
  page: { fontFamily: "Mukta", fontSize: 10, padding: 40, color: palette.ink, lineHeight: 1.4 },
  row: { flexDirection: "row", justifyContent: "space-between" },
  h1: { fontSize: 20, fontWeight: 700, lineHeight: 1.25, marginBottom: 4 },
  b: { fontWeight: 700 },
  soft: { color: palette.muted },
  label: { fontSize: 8, fontWeight: 700, color: palette.muted, textTransform: "uppercase", marginBottom: 2 },
  th: { flexDirection: "row", justifyContent: "space-between", borderBottomWidth: 1, borderBottomColor: palette.line, paddingVertical: 4 },
  td: { flexDirection: "row", justifyContent: "space-between", borderBottomWidth: 0.5, borderBottomColor: palette.line, paddingVertical: 5 },
  box: { backgroundColor: palette.bg, padding: 10, borderRadius: 6, marginTop: 16 },
  foot: { position: "absolute", bottom: 24, left: 40, right: 40, fontSize: 8, color: palette.muted, textAlign: "center" },
});

export function InvoicePdf({ d, qr }: { d: InvoiceData; qr?: string }) {
  const tot = (label: string, v: string, bold = false) => (
    <View style={[s.row, { marginTop: 2 }]}><Text style={bold ? s.b : undefined}>{label}</Text><Text style={bold ? s.b : undefined}>{v}</Text></View>
  );
  return (
    <Document title={`Invoice ${d.number ?? ""}`}>
      <Page size="A4" style={s.page}>
        <View style={s.row}>
          <View style={{ maxWidth: 280 }}>
            <Text style={s.h1}>{d.creator}</Text>
            {d.ws.address && <Text style={s.soft}>{d.ws.address}</Text>}
            {d.ws.gstin && <Text style={s.soft}>GSTIN: {d.ws.gstin}</Text>}
          </View>
          <View style={{ textAlign: "right" }}>
            <Text style={s.h1}>{d.gstOn ? "TAX INVOICE" : "INVOICE"}</Text>
            <Text style={s.b}>{d.number ?? "Draft"}</Text>
            <Text style={s.soft}>Date: {fmtDate(d.date, "en-IN", true)}</Text>
            {d.due_date && <Text style={s.soft}>Due: {fmtDate(d.due_date, "en-IN", true)}</Text>}
          </View>
        </View>

        <View style={{ marginTop: 22 }}>
          <Text style={s.label}>Bill to</Text>
          <Text style={s.b}>{d.brand.name}</Text>
          {d.brand.billing_address && <Text style={s.soft}>{d.brand.billing_address}</Text>}
          {d.brand.gstin && <Text style={s.soft}>GSTIN: {d.brand.gstin}</Text>}
        </View>

        <View style={{ marginTop: 22 }}>
          <View style={s.th}><Text style={s.label}>Description</Text><Text style={s.label}>Amount</Text></View>
          {d.lines.map((l, i) => <View key={i} style={s.td}><Text style={{ maxWidth: 380 }}>{l.description}</Text><Text>{formatPaise(l.amount_paise)}</Text></View>)}
        </View>

        <View style={{ marginTop: 12, alignSelf: "flex-end", width: 230 }}>
          {tot("Subtotal", formatPaise(d.subtotal))}
          {d.gst > 0 && tot("GST (18%)", formatPaise(d.gst))}
          {tot("Total", formatPaise(d.total), !d.tds)}
          {d.tds > 0 && tot("Less: TDS (to be deducted)", `− ${formatPaise(d.tds)}`)}
          {d.tds > 0 && tot("Amount payable", formatPaise(d.payable), true)}
          {d.paid > 0 && tot("Received", formatPaise(d.paid))}
        </View>

        {(d.ws.upi_id || d.ws.bank_account) && (
          <View style={[s.box, s.row]}>
            <View>
              <Text style={s.label}>Payment details</Text>
              {d.ws.upi_id && <Text>UPI: {d.ws.upi_id}</Text>}
              {d.ws.bank_account && <Text>Bank: {d.ws.bank_name} · A/c {d.ws.bank_account}</Text>}
              {d.ws.bank_ifsc && <Text>IFSC: {d.ws.bank_ifsc}</Text>}
            </View>
            {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image has no alt */}
            {qr && <Image src={qr} style={{ width: 70, height: 70 }} />}
          </View>
        )}
        <Text style={s.foot} fixed>Created with Kolabo · kolabo.in</Text>
      </Page>
    </Document>
  );
}

export function ContractPdf({ c, creator }: { c: Clauses; creator: string }) {
  return (
    <Document title="Collaboration Agreement">
      <Page size="A4" style={s.page}>
        <Text style={s.h1}>Collaboration Agreement</Text>
        <Text style={[s.soft, { marginBottom: 14 }]}>{creator || c.creatorName} × {c.brandName}</Text>
        {c.manual ? (
          <Text style={s.soft}>The creator sent this agreement outside Kolabo and marked it as sent.</Text>
        ) : (
          contractSections(c).map((sec, i) => (
            <View key={sec.heading} style={{ marginBottom: 10 }} wrap={false}>
              <Text style={s.b}>{i + 1}. {sec.heading}</Text>
              {sec.body.map((line, j) => <Text key={j} style={[s.soft, { marginTop: 2 }]}>{line}</Text>)}
            </View>
          ))
        )}
        <Text style={[s.soft, { marginTop: 14, fontSize: 8 }]}>{DISCLAIMER}</Text>
        <Text style={s.foot} fixed>Created with Kolabo · kolabo.in</Text>
      </Page>
    </Document>
  );
}

/** Tax summary for one financial year, for the creator's accountant. */
export function TaxPdf({ t, name }: { t: TaxSummary; name: string }) {
  const cols = (cells: string[], bold = false) => (
    <View style={bold ? s.th : s.td}>
      {cells.map((c, i) => <Text key={i} style={[{ width: i === 0 ? "28%" : "18%", textAlign: i === 0 ? "left" : "right" }, bold ? s.b : {}]}>{c}</Text>)}
    </View>
  );
  const money = (n: number) => formatPaise(n);
  return (
    <Document title={`Tax summary FY ${t.fy}`}>
      <Page size="A4" style={s.page}>
        <Text style={s.h1}>Tax summary, FY {t.fy}</Text>
        <Text style={[s.soft, { marginBottom: 14 }]}>{name} · For your accountant. Not tax advice.</Text>
        {cols(["Quarter", "Invoiced (before GST)", "GST charged", "TDS deducted", "Money received"], true)}
        {t.quarters.map((q, i) => <View key={i}>{cols([`Q${i + 1} (${QUARTER_MONTHS[i]})`, money(q.invoiced), money(q.gst), money(q.tds), money(q.received)])}</View>)}
        {cols(["Total", money(t.total.invoiced), money(t.total.gst), money(t.total.tds), money(t.total.received)], true)}

        <Text style={[s.label, { marginTop: 22 }]}>Invoices ({t.invoices.length})</Text>
        <View style={s.th}>
          {["Invoice", "Date", "Brand", "Before GST", "GST", "TDS"].map((h, i) => <Text key={h} style={[s.b, { width: ["22%", "14%", "22%", "14%", "14%", "14%"][i], textAlign: i > 2 ? "right" : "left" }]}>{h}</Text>)}
        </View>
        {t.invoices.map((inv) => (
          <View key={inv.number} style={s.td} wrap={false}>
            {[inv.number ?? "", fmtDate(inv.date, "en-IN", true), inv.brand, money(inv.subtotal), money(inv.gst), money(inv.tds)].map((c, i) => (
              <Text key={i} style={{ width: ["22%", "14%", "22%", "14%", "14%", "14%"][i], textAlign: i > 2 ? "right" : "left" }}>{c}</Text>
            ))}
          </View>
        ))}
        {t.invoices.length === 0 && <Text style={[s.soft, { marginTop: 6 }]}>No invoices this year.</Text>}
        <Text style={s.foot} fixed>Created with Kolabo · kolabo.in</Text>
      </Page>
    </Document>
  );
}
