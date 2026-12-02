import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";
import { EmergencyStrip } from "@/components/emergency-strip";
import { DisclaimerBanner } from "@/components/disclaimer-banner";
import { Navbar } from "@/components/navbar";
import { ChatWidget } from "@/components/chat-widget";
import { ProfileGate } from "@/components/profile-gate";
import { SiteFooter } from "@/components/site-footer";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
});

export const metadata: Metadata = {
  title: "MediAssist — Digital Healthcare Assistant",
  description:
    "MediAssist provides trusted health articles, doctor booking, video consultations, and a medical information assistant for India.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${jakarta.variable} font-sans`}>
        <Providers>
          <EmergencyStrip />
          <DisclaimerBanner />
          <Navbar />
          <ProfileGate />
          <main className="mx-auto min-h-[70vh] max-w-6xl px-4 py-8">{children}</main>
          <SiteFooter />
          <ChatWidget />
        </Providers>
      </body>
    </html>
  );
}
