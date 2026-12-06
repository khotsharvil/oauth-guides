import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "OAuth Setup Guides",
  description: "How hard is it to get an OAuth app approved? Honest, sourced setup guides for any app, generated live by an agent.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <header className="border-b border-stone-200 bg-white">
          <div className="mx-auto max-w-4xl px-4 py-3 flex items-center justify-between">
            <Link href="/" className="font-semibold tracking-tight">OAuth Setup Guides</Link>
            <span className="text-xs text-stone-500">for developers building agents on Composio</span>
          </div>
        </header>
        <main className="mx-auto w-full max-w-4xl px-4 py-8 flex-1">{children}</main>
        <footer className="mx-auto max-w-4xl px-4 py-6 text-xs text-stone-500">
          Every claim is labelled: <b>Tested</b> (a human walked it) · <b>Sourced</b> (quote checked by code against the page) · <b>Community</b> (forums, not official) · <b>Uncertain</b>.
        </footer>
      </body>
    </html>
  );
}
