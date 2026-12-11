import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible, Big_Shoulders } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const atkinson = Atkinson_Hyperlegible({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-atkinson",
  display: "swap",
});
const shoulders = Big_Shoulders({
  subsets: ["latin"],
  weight: ["800"],
  variable: "--font-shoulders",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Card offers Sri Lanka: which card gets a discount here?", template: "%s | Card offers Sri Lanka" },
  description:
    "Search a shop, restaurant or hotel and see which Sri Lankan bank cards get a discount there, with caps, days and expiry dates.",
};

export const viewport: Viewport = { themeColor: "#12302b", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-LK" className={`${atkinson.variable} ${shoulders.variable}`}>
      <body className="min-h-dvh">
        <div className="mx-auto max-w-2xl px-4 pb-16">
          <header className="flex items-baseline justify-between py-4">
            <Link href="/" className="font-bold tracking-tight text-ink no-underline">
              cardoffers<span className="text-thambili-deep">.lk</span>
            </Link>
          </header>
          {children}
          <footer className="mt-16 border-t border-mist pt-6 text-sm text-ink-soft">
            <p className="max-w-prose">
              Not affiliated with any bank. Offers are copied from each bank&apos;s public website and can change at any
              time; the bank&apos;s own page is the final word. Banks can ask for content to be corrected or removed on{" "}
              <a className="underline" href="https://github.com/Ahmad3752/cardoffers-lk/issues">
                GitHub
              </a>
              .
            </p>
          </footer>
        </div>
      </body>
    </html>
  );
}
