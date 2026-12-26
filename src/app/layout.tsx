import type { Metadata } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { AppProvider } from "@/components/app-provider";
import { getSessionFromCookies } from "@/lib/security/session";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  weight: ["400", "500", "600", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: "EduCRM — Zero-Trust Omnichannel Admissions Platform",
  description:
    "DPDP Act compliant higher-education admissions CRM unifying Calls, WhatsApp, SMS, Email, Web Chat, Video, and Walk-ins with AI Thread Briefs and Insider-Threat Sentinel.",
};

export const dynamic = "force-dynamic";

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const initialSession = await getSessionFromCookies();

  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-slate-50 text-slate-900 font-sans">
        <AppProvider initialSession={initialSession}>{children}</AppProvider>
      </body>
    </html>
  );
}
