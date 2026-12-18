import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { StoreProvider } from "../lib/store";
import { Header } from "../components/Header";
import { Footer } from "../components/Footer";
import { ToastProvider } from "../components/Toast";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "DEXVAULT — Solana Crowdfunding & Escrow",
  description:
    "Launch campaigns with a goal and deadline, contribute SOL into escrow, and get automatic refunds if the goal isn't met.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-grid">
        <StoreProvider>
          <ToastProvider>
            <Header />
            <main className="flex-1 w-full">{children}</main>
            <Footer />
          </ToastProvider>
        </StoreProvider>
      </body>
    </html>
  );
}
