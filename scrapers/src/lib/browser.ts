// Step 2 of the block escalation in CLAUDE.md: load pages in a real Chrome (headless) so the
// bank's JavaScript challenge (Sucuri, Imperva) runs and sets its cookie, then read the HTML.
// Uses the Chrome already installed on the machine (GitHub's Ubuntu runners have it too), so
// there is no browser download. Set CHROME_PATH to point at a different Chrome binary.
import { type Browser, chromium, type Page } from "playwright-core";

export interface BrowserPageOptions {
  /** Wait after the page loads, for scripts that render offers late. */
  settleMs?: number;
  /** Gap between pages in one session, like PoliteHttp's per-host delay. */
  gapMs?: number;
  timeoutMs?: number;
  /** "networkidle" waits for trackers too; "domcontentloaded" is faster on busy sites. */
  waitUntil?: "networkidle" | "domcontentloaded" | "load";
  /**
   * Keep reading the page (up to `timeoutMs`) until its HTML contains this text, or passes this
   * check. Use with "domcontentloaded" on pages that never go network-idle, or whose JavaScript
   * challenge reloads the page first: we poll instead of trusting the first load.
   */
  waitFor?: string | ((html: string) => boolean);
  /** Don't download images, media or fonts (we only read the HTML). Faster and lighter on the bank. */
  skipAssets?: boolean;
}

export type GetHtml = (url: string) => Promise<string>;

/** What a browser session can hand to plain requests after passing a challenge. */
export interface BrowserSession {
  /** `Cookie` header value for this URL, from the browser's cookie jar. */
  cookieHeader(url: string): Promise<string>;
  /** The browser's own User-Agent (some firewalls tie their cookie to it). */
  userAgent(): Promise<string>;
}

const CHALLENGE = (html: string) =>
  /<title>\s*You are being redirected/i.test(html) || /_Incapsula_Resource/.test(html.slice(0, 600));

/** Opens Chrome once and hands `fn` a polite, one-tab `getHtml`. Chrome is closed afterwards. */
export async function withBrowser<T>(
  fn: (getHtml: GetHtml, session: BrowserSession) => Promise<T>,
  opts: BrowserPageOptions = {},
): Promise<T> {
  const { settleMs = 2000, gapMs = 1500, timeoutMs = 60_000, waitUntil = "networkidle", waitFor, skipAssets = false } = opts;
  let browser: Browser | undefined;
  try {
    browser = await chromium.launch(
      process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH, headless: true } : { channel: "chrome", headless: true },
    );
    const page = await browser.newPage();
    if (skipAssets) {
      await page.route("**/*", (route) =>
        ["image", "media", "font"].includes(route.request().resourceType()) ? route.abort() : route.continue(),
      );
    }
    let first = true;
    const getHtml: GetHtml = async (url) => {
      if (!first) await page.waitForTimeout(gapMs);
      first = false;
      await page.goto(url, { waitUntil, timeout: timeoutMs });
      await page.waitForTimeout(settleMs);
      const html = waitFor ? await pollUntil(page, waitFor, timeoutMs) : await page.content();
      if (CHALLENGE(html)) throw new Error(`blocked: challenge page still showing for ${url}`);
      return html;
    };
    const session: BrowserSession = {
      cookieHeader: async (url) => (await page.context().cookies(url)).map((c) => `${c.name}=${c.value}`).join("; "),
      userAgent: () => page.evaluate(() => navigator.userAgent),
    };
    return await fn(getHtml, session);
  } finally {
    await browser?.close();
  }
}

/** Reads the page every half second until `ready` holds; returns the last HTML read either way. */
async function pollUntil(page: Page, ready: string | ((html: string) => boolean), timeoutMs: number): Promise<string> {
  const check = typeof ready === "string" ? (html: string) => html.includes(ready) : ready;
  const deadline = Date.now() + timeoutMs;
  let html = "";
  for (;;) {
    // content() throws while a challenge reload is navigating; just try again.
    html = await page.content().catch(() => html);
    if (check(html) || Date.now() > deadline) return html;
    await page.waitForTimeout(500);
  }
}

/** Loads each URL in order in one Chrome tab and returns their HTML. */
export async function browserGetHtml(urls: string[], opts: BrowserPageOptions = {}): Promise<string[]> {
  return withBrowser(async (getHtml) => {
    const out: string[] = [];
    for (const url of urls) out.push(await getHtml(url));
    return out;
  }, opts);
}
