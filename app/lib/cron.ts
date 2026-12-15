import { timingSafeEqual } from "node:crypto";

/** The workflow the daily cron starts (GitHub runs the scraper; see docs/PROGRESS.md → Deployment). */
export const SCRAPE_WORKFLOW = { repo: "Ahmad3752/cardoffers-lk", file: "scrape.yml", ref: "main" } as const;

/**
 * Vercel Cron calls with `Authorization: Bearer <CRON_SECRET>`. Anyone else is refused, so a stranger
 * can't start scrapes. No secret configured means nobody is allowed. Constant-time comparison.
 */
export function isCronAuthorized(authorization: string | null, secret: string | undefined): boolean {
  if (!secret || !authorization) return false;
  const given = Buffer.from(authorization);
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** The GitHub API call that presses "Run workflow" (workflow_dispatch). GitHub answers 204 when it starts. */
export function dispatchRequest(token: string, w: typeof SCRAPE_WORKFLOW = SCRAPE_WORKFLOW): { url: string; init: RequestInit } {
  return {
    url: `https://api.github.com/repos/${w.repo}/actions/workflows/${w.file}/dispatches`,
    init: {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "cardoffers-lk-cron",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ ref: w.ref }),
      cache: "no-store",
    },
  };
}
