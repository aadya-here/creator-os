import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Geist, Mukta } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  weight: ["500", "700", "800"],
});

// Devanagari fallback for Hindi copy.
const mukta = Mukta({
  variable: "--font-mukta",
  subsets: ["devanagari", "latin"],
  weight: ["400", "600", "700"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://kolabo.in"),
  title: "Kolabo — every brand deal in one place, from first DM to payment",
  description:
    "Brand deal tracker for Indian creators: WhatsApp-ready influencer contracts, GST/TDS-ready invoices with UPI, deadline reminders and payment tracking. In Hindi and English. Free forever, pay once.",
  keywords: [
    "brand deal tracker",
    "invoice for influencers India",
    "creator invoice GST",
    "influencer contract template India",
    "influencer payment late",
    "talent agency software India",
  ],
  alternates: { canonical: "/", languages: { "en-IN": "/", "hi-IN": "/hi" } },
  openGraph: {
    title: "Kolabo — every brand deal in one place",
    description: "Track deals, send contracts and invoices on WhatsApp, get paid on time. Made for Indian creators.",
    locale: "en_IN",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#fff8ee",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${bricolage.variable} ${mukta.variable} antialiased`}
    >
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
