import type { Metadata, Viewport } from "next";
import { Karla, Montserrat, Mukta } from "next/font/google";
import Script from "next/script";
import "./globals.css";

const karla = Karla({
  variable: "--font-karla",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const montserrat = Montserrat({
  variable: "--font-montserrat",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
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
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f3ea" },
    { media: "(prefers-color-scheme: dark)", color: "#080e20" },
  ],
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
      suppressHydrationWarning
      data-scroll-behavior="smooth"
      className={`${karla.variable} ${montserrat.variable} ${mukta.variable} antialiased`}
    >
      <body className="min-h-dvh">
        {children}
        {/* Sets data-theme before first paint, from the saved choice or the system setting (no flash). */}
        <Script id="theme" strategy="beforeInteractive">
          {`try{var t=localStorage.getItem("kolabo-theme");if(t!=="light"&&t!=="dark")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=t}catch(e){}`}
        </Script>
      </body>
    </html>
  );
}
