import type { Metadata } from "next";
import { Landing } from "@/components/landing/landing";

// Hindi/Hinglish version, server-rendered in Hindi so search engines index it.
export const metadata: Metadata = {
  title: "Kolabo — Har brand deal, ek jagah. Deadline se payment tak.",
  description:
    "Creators ke liye brand deal tracker: WhatsApp pe contract aur GST wala invoice, deadline reminders, payment tracking. Hindi aur English mein. Hamesha free.",
  alternates: { canonical: "/hi", languages: { "en-IN": "/", "hi-IN": "/hi" } },
  openGraph: { locale: "hi_IN" },
};

export default function HindiHome() {
  return <Landing defaultLang="hi" />;
}
