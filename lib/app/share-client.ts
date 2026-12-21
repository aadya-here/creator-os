/** WhatsApp first: the PDF through the phone's share sheet where supported, otherwise a wa.me link. Kolabo sends nothing itself. */
export async function shareDoc(o: { title: string; text: string; url: string; pdfUrl?: string; phone?: string | null }): Promise<"shared" | "whatsapp" | "cancelled"> {
  try {
    if (o.pdfUrl && typeof navigator.canShare === "function") {
      const blob = await (await fetch(o.pdfUrl)).blob();
      const file = new File([blob], `${o.title}.pdf`, { type: "application/pdf" });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], text: `${o.text}\n${o.url}` });
        return "shared";
      }
    }
  } catch (e) {
    if ((e as Error).name === "AbortError") return "cancelled";
  }
  window.open(`https://wa.me/${o.phone ? `91${o.phone}` : ""}?text=${encodeURIComponent(`${o.text}\n${o.url}`)}`, "_blank", "noopener");
  return "whatsapp";
}
