import type { Metadata } from "next";
import { Instrument_Sans, JetBrains_Mono } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const instrument = Instrument_Sans({ variable: "--font-instrument", subsets: ["latin"] });
const jetbrains = JetBrains_Mono({ variable: "--font-jetbrains", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "OAuth Setup Guides",
  description: "How long until your agent can act in someone's account? Sourced OAuth setup guides for any app, written live by an agent that shows its evidence.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${instrument.variable} ${jetbrains.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <header className="border-b border-[var(--rule)]">
          <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3 sm:px-6">
            <Link href="/" className="font-semibold tracking-tight">
              OAuth Setup Guides
            </Link>
            <a href="https://github.com/khotsharvil/oauth-guides" className="text-sm text-[var(--muted)] hover:text-[var(--ink)]">
              Source and README
            </a>
          </div>
        </header>
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-6">{children}</main>
        <footer className="mx-auto w-full max-w-5xl px-4 pb-10 text-sm text-[var(--muted)] sm:px-6">
          <p className="max-w-[72ch]">
            Every claim carries a label. Tested: a person did it. Sourced: code found the quoted words on the cited page. Community: forums and blogs. Uncertain: no checkable
            evidence, shown rather than hidden.
          </p>
        </footer>
      </body>
    </html>
  );
}
