// Temporary: does People's Bank block GitHub's runners for plain requests, a browser User-Agent, and Chrome?
import { chromium } from "playwright-core";

const URL = "https://www.peoplesbank.lk/special-offers/";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const title = (h: string) => (h.match(/<title[^>]*>([^<]*)/i)?.[1] ?? "").trim().slice(0, 70);
for (const [label, headers] of [
  ["OURS", { "User-Agent": "cardoffers-lk/0.1 (+https://github.com/Ahmad3752/cardoffers-lk)" }],
  ["BROWSER-UA", { "User-Agent": UA, Accept: "text/html,application/xhtml+xml", "Accept-Language": "en-US,en;q=0.9" }],
] as const) {
  try {
    const r = await fetch(URL, { headers });
    const h = await r.text();
    console.log(`${label} ${r.status} ${h.length}b server=${r.headers.get("server")} "${title(h)}"`);
  } catch (e) {
    console.log(`${label} error ${(e as Error).message}`);
  }
}
const b = await chromium.launch({ channel: "chrome", headless: true });
const p = await b.newPage();
try {
  const resp = await p.goto(URL, { waitUntil: "domcontentloaded", timeout: 45000 });
  await p.waitForTimeout(6000);
  const h = await p.content();
  console.log(`CHROME ${resp?.status()} ${h.length}b "${title(h)}"`);
} catch (e) {
  console.log(`CHROME error ${(e as Error).message.split("\n")[0]}`);
}
await b.close();
