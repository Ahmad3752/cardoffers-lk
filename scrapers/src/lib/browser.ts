// Step 2 of the block escalation in CLAUDE.md: load a page in a real Chrome (headless) so the
// bank's JavaScript challenge (Sucuri, Imperva) runs and sets its cookie, then read the HTML.
// Uses the Chrome already installed on the machine (GitHub's Ubuntu runners have it too), so
// there is no browser download. Set CHROME_PATH to point at a different Chrome binary.
import { type Browser, chromium } from "playwright-core";

export interface BrowserPageOptions {
  /** Wait after the page settles, for scripts that render offers late. */
  settleMs?: number;
  /** Gap between pages in one session, like PoliteHttp's per-host delay. */
  gapMs?: number;
  timeoutMs?: number;
}

/** Opens Chrome once, loads each URL in order in one tab, and returns their HTML. */
export async function browserGetHtml(urls: string[], opts: BrowserPageOptions = {}): Promise<string[]> {
  const { settleMs = 2000, gapMs = 1500, timeoutMs = 60_000 } = opts;
  let browser: Browser | undefined;
  try {
    browser = await chromium.launch(
      process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH, headless: true } : { channel: "chrome", headless: true },
    );
    const page = await browser.newPage();
    const out: string[] = [];
    for (const [i, url] of urls.entries()) {
      if (i > 0) await page.waitForTimeout(gapMs);
      await page.goto(url, { waitUntil: "networkidle", timeout: timeoutMs });
      await page.waitForTimeout(settleMs);
      const html = await page.content();
      if (/<title>\s*You are being redirected/i.test(html) || /_Incapsula_Resource/.test(html.slice(0, 600))) {
        throw new Error(`blocked: challenge page still showing for ${url}`);
      }
      out.push(html);
    }
    return out;
  } finally {
    await browser?.close();
  }
}
