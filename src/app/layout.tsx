import type { Metadata } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin", "latin-ext"],
  variable: "--font-sans",
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  weight: ["400", "500", "600"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "EDS Dental Clinic — 24/7 WhatsApp Booking Live Demo",
  description:
    "Interactive 2-minute WhatsApp booking demo for dental clinics. Watch patient messages lock live onto the reception calendar with bilingual Albanian/English responses.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="sq" className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-screen bg-[#090E0D] text-[#F6F4EE] antialiased selection:bg-emerald-500/30 selection:text-[#F6F4EE]">
        {children}
      </body>
    </html>
  );
}
