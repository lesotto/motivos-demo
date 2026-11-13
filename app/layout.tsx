import { ClerkProvider } from "@/demo/clerk";
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";

import { Toaster } from "@/components/ui/sonner";
import { clerkAppearance } from "@/config/clerkAppearance";
import { ApiTokenProvider } from "@/providers/ApiTokenProvider";
import { ProfileProvider } from "@/providers/ProfileProvider";
import { ToastProvider } from "@/providers/ToastProvider";

import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "MotivOS",
  description: "Dealer-operator interface for MotivOS",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>): Promise<React.JSX.Element> {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <ClerkProvider appearance={clerkAppearance}>
          {children}
          <Toaster />
          <ApiTokenProvider />
          <ProfileProvider />
          <ToastProvider />
        </ClerkProvider>
      </body>
    </html>
  );
}
