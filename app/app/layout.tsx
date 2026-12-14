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
  // Next has no metrics for this font, so it cannot size a fallback; the CSS falls back to Arial Narrow.
  adjustFontFallback: false,
  fallback: ["Arial Narrow", "sans-serif"],
});

export const metadata: Metadata = {
  title: { default: "Card offers Sri Lanka: which card gets a discount here?", template: "%s | Card offers Sri Lanka" },
  description:
    "Search a shop, restaurant or hotel and see which Sri Lankan bank cards get a discount there, with caps, days and expiry dates.",
};

export const viewport: Viewport = { themeColor: "#f3f3f4", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // suppressHydrationWarning: browser extensions (dark-mode ones like Night Eye) add attributes to <html>
    // before React loads. It only silences attribute differences on this one element.
    <html lang="en-LK" className={`${atkinson.variable} ${shoulders.variable}`} suppressHydrationWarning>
      <body className="min-h-dvh">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-accent focus:px-4 focus:py-2 focus:text-white"
        >
          Skip to offers
        </a>
        <header className="border-b border-mist bg-card/90 backdrop-blur supports-[backdrop-filter]:bg-card/80 sticky top-0 z-40">
          <div className="mx-auto flex h-14 max-w-3xl items-center justify-between gap-4 px-4">
            <Link href="/" className="inline-flex min-h-11 items-center gap-2.5 text-lg font-bold tracking-tight text-ink no-underline">
              {/* Same mark as app/icon.svg (the tab icon). */}
              <svg viewBox="0 0 64 64" aria-hidden="true" focusable="false" className="h-7 w-7 shrink-0">
                <rect width="64" height="64" rx="14" fill="#1a5fb4" />
                <circle cx="21" cy="21" r="7.5" fill="#fff" />
                <circle cx="43" cy="43" r="7.5" fill="#fff" />
                <path d="M46 15 18 49" stroke="#fff" strokeWidth="7" strokeLinecap="round" />
              </svg>
              <span>
                cardoffers<span className="text-accent">.lk</span>
              </span>
            </Link>
            <p className="hidden text-sm text-ink-soft sm:block">Every bank card offer in Sri Lanka, in one place</p>
          </div>
        </header>
        <div id="main" className="mx-auto max-w-3xl px-4 pb-16">
          {children}
          <footer className="mt-16 border-t border-mist pt-6 text-sm text-ink-soft">
            <p className="max-w-prose">
              Not affiliated with any bank. Offers are copied from each bank&apos;s public website and can change at any
              time; the bank&apos;s own page is the final word. Banks can ask for content to be corrected or removed on{" "}
              <a className="text-accent underline-offset-2 hover:underline" href="https://github.com/Ahmad3752/cardoffers-lk/issues">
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
