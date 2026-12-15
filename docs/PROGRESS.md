# Progress: all banks run

Started 2026-12-11. Plan: `docs/ALL_BANKS.md`. If a session ends, the next one continues from this table.

| Bank | Status | Offers | Notes | Needs user? |
|---|---|---|---|---|
| HNB | done | 1282 | JSON API, adapter finished before this run | no |
| DFCC | done | 153 | RSC payload of the Visa + Mastercard pages; no debit offers found; ~27 offers fall in category other | no |
| People's Bank | done | 539 | category pages (credit + debit); REST API 403 so not used; ~2.5 min run | no |
| NDB | done | 198 | list page + 198 detail pages (~1.7 min run) | no |
| Seylan | done | 358 | category pages (credit+debit) + 358 offer pages for dates and terms (~12 min run) | no |
| Pan Asia | done | 159 | 13 Dec: headless Chrome passes the Sucuri challenge; inline `arr_offers` array | no |
| Union Bank | done | 66 | 13 Dec: headless Chrome passes the Imperva challenge; category pages + offer pages (~10 min run) | no |
| Cargills | done (via aggregator) | 38 | 13 Dec: read from slcardoffers.com (the bank posts images + PDFs); data last checked there Nov 9 / Aug 31 | no |
| NSB | done | 22 | WordPress posts + post pages; mostly expired debit offers; REST API 500 so not used | no |
| HSBC | stuck | 0 | offers page URL not found: guessed URLs 404, sitemap has no card pages | no |
| Standard Chartered | stuck | 0 | no offers pages; its Sri Lankan cards are serviced by DFCC, so those offers are in the DFCC data | no |
| Commercial Bank | done | 118 | 13 Dec: browser User-Agent; list + offer pages, slowed to stay under CloudFront's rate limit (~6 min run) | no |
| BOC | done | 68 | category pages + the site's own ?page=N JSON (6 per page); ~16 s run | no |
| Nations Trust | done | 284 | list page only: detail pages answer 403 after ~100 requests, so no card types/caps yet (TODO slow enrich) | no |
| Sampath | done | 157 | 13 Dec: own API; needs headers `locale: en` + `platform: web` (found by watching the page in Chrome); 183 records, 157 after merging copies | no |


Card picker: done (My card dropdown after Bank; `data/cards.json`; `offer_cards` filled after every scrape).
Final checks (11 Dec 2026): typecheck clean, 24 test files / 280 tests pass, `npm run build` for the app green, full `npm run scrape` run.

---

# Final report (11 Dec 2026)

## Banks

| Bank | Status | Live offers | Source type |
|---|---|---|---|
| HNB | done | 1282 | JSON API |
| People's Bank | done | 534 | HTML category pages |
| Seylan | done | 352 | HTML list + detail pages |
| Nations Trust | done (list only) | 281 | HTML list page |
| NDB | done | 197 | HTML list + detail pages |
| DFCC | done | 145 | Next.js RSC payload |
| BOC | done | 68 | HTML + the site's own JSON |
| NSB | done | 12 | WordPress posts (mostly expired) |
| Sampath | needs-user | 0 | JSON API, returns empty without browser data |
| Pan Asia | blocked | 0 | Sucuri JavaScript challenge |
| Union Bank | blocked | 0 | Imperva JavaScript challenge |
| Commercial Bank | blocked | 0 | CloudFront 403 |
| Cargills | needs-ai-extraction | 0 | poster images + PDFs |
| HSBC | stuck | 0 | no offers URL found |
| Standard Chartered | stuck | 0 | no offers pages (offers appear under DFCC) |

"Live" = not removed and end date empty or on/after 2026-12-11. 8 of 15 banks work; 2871 live offers.

## Totals (from db/local.db)

- **By category:** fashion 927, other 305, dining 299, leisure 271, hotels 254, home 191, online 179, travel 141, automotive 117, health 77, electronics 68, supermarket 38, fuel 4.
- **Credit vs debit (who the offer is for):** credit cards only 1584, debit cards only 421, any card 594, specific cards 272. For 258 offers the bank does not say which cards, so they stay visible with "Cards not stated by the bank".
- **Card links:** 16152 offer-to-card links across 2907 offers.

## What the user must do

1. **Sampath:** open https://www.sampath.lk card promotions in Chrome, DevTools, Network, Fetch/XHR, click the `card-promotions` request that has data, right-click, Copy as cURL, **remove the cookies**, and paste it to me. Exact steps are in docs/SOURCES.md.
2. **Pan Asia, Union Bank, Commercial Bank:** they block our honest User-Agent. We do not evade. Ask each bank (or a contact there) to allow `cardoffers-lk/0.1` or to give a feed or API.
3. **HSBC:** send the real URL of the Sri Lanka card offers page, if one exists.
4. **Cargills:** decide on Claude Haiku poster extraction (the next feature). Sample files are in scrapers/fixtures/cargills/samples/.
5. **Nations Trust:** detail pages answer 403 after about 100 fast requests, so offers have no card type or caps yet. A slow enrichment (TODO in ntb.ts) fixes this.
6. **Cards list:** check data/cards.json. HNB and Seylan are verified. DFCC, People's, NSB, BOC and NTB are generic entries (credit by network plus one debit card), because their card pages could not be read. NDB lists tiers only.
7. **Deploy:** create Turso and Vercel accounts and give me `DATABASE_URL` and `DATABASE_AUTH_TOKEN`. Add a daily GitHub Actions scrape. A full run takes about 15 minutes (HNB 11, Seylan 11), so it must run in the background.
8. **Push:** these commits are local only. Push with `/cmd/git.exe push`.
9. **Open questions from the grilling:** hosting, how often to refresh, domain name. Not answered yet.

## Notes and caveats

- In the full parallel run People's Bank timed out once (8 banks in parallel is slower than one at a time). The sanity gate kept its old offers, and a run on its own succeeded (539 offers, 128 s). A daily job should run banks in sequence or raise that timeout.
- HNB showed "updated 1285" because every offer hash changed when eligibility fields were added. This is expected once.
- DFCC has no debit offers. NSB offers are mostly expired.
- Unblocking: Sampath (needs-user), Pan Asia / Union / Commercial (bank permission), Cargills (AI extraction), HSBC (a URL).

---

# Update: blocked banks unblocked (13 Dec 2026)

The owner changed the scraping rules (CLAUDE.md, "block escalation"): browser User-Agent first, then a real
headless browser, and other aggregators as a fallback source. CAPTCHAs are still never solved; polite limits stay.

| Bank | Status | Live offers | Source type |
|---|---|---|---|
| HNB | done | 1248 | JSON API |
| People's Bank | done | 514 | HTML category pages |
| Seylan | done | 351 | HTML list + detail pages |
| Nations Trust | done (list only) | 277 | HTML list page |
| NDB | done | 177 | HTML list + detail pages |
| Pan Asia | done | 156 | headless Chrome, inline offer array |
| DFCC | done | 145 | Next.js page data |
| Commercial Bank | done | 118 | HTML, browser User-Agent |
| Sampath | done | 153 | JSON API (own), 2 extra headers |
| BOC | done | 68 | HTML + the site's own JSON |
| Union Bank | done | 63 | headless Chrome, HTML |
| Cargills | via slcardoffers.com | 38 | aggregator pages (JSON-LD) |
| NSB | done | 12 | WordPress posts |
| HSBC | stuck | 0 | no offers URL found |
| Standard Chartered | stuck | 0 | no offers pages (offers appear under DFCC) |

**13 banks, 3320 live offers** (after Sampath moved to its own API) (live = not removed, end date empty or on/after 2026-12-13). 38 of them (Cargills) are read via
slcardoffers.com and say so on the offer page.

- By category: fashion 949, dining 399, hotels 343, other 335, leisure 294, home 203, online 193, travel 162,
  automotive 123, electronics 98, health 96, supermarket 71, fuel 4.
- Who the offer is for: credit only 1709, debit only 408, any card 694, specific cards 459; 282 do not say (shown
  with "Cards not stated by the bank").
- Card links: 17053 across 3391 offers; 55 cards in `data/cards.json`.

Caveats:
- Cargills data comes from another aggregator and was last checked there on 9 Nov 2026 (8 offers on 31 Aug). End
  dates are still in the future, but details may have changed. Sampath now comes from its own API (no cURL needed).
- slcardoffers.com answers HTTP 429 to quick runs: the adapter waits 1.5 s per page and honours Retry-After.
- Commercial Bank's CloudFront blocks one IP after ~75 quick requests; the adapter waits 2.5 s per offer page.
- Pan Asia and Union need Google Chrome installed where the scraper runs (GitHub's Ubuntu runners have it).

---

# Deployment (13 Dec 2026)

Everything runs on free plans and needs no laptop.

| Piece | Where | Notes |
|---|---|---|
| Database | Turso, `aws-ap-south-1` (Mumbai) | `DATABASE_URL` + `DATABASE_AUTH_TOKEN` (local: `.ENV`, never committed) |
| Site | Vercel project `cardoffers-lk`, https://cardoffers-lk-roan.vercel.app | Root directory `app`, install command `cd .. && npm ci` (the whole monorepo, so root dev tools like vitest are there for the type check), Node 22, functions in `bom1` (Mumbai, next to Turso) |
| Daily scrape | GitHub Actions, `.github/workflows/scrape.yml`, started by Vercel Cron (`app/vercel.json` → `/api/cron/scrape`, 22:00 UTC ± 59 min) with a fine-grained token (`GITHUB_DISPATCH_TOKEN`, Actions read/write, this repo only, expires 15 Dec 2027) and `CRON_SECRET` in Vercel | (GitHub's own schedule dropped 15 Dec 2026: one run 11.5 h late, one never ran); ~12 min; 10 banks (3 more from the laptop, below); "Run workflow" button for a manual run; same two values as repo secrets; no GitHub schedule, so nothing for GitHub to disable after 60 quiet days |

- Pages are `force-dynamic` and read Turso on each request, so a finished scrape is live at once. No redeploy.
- A run fails (GitHub emails the owner) if any bank fails; the sanity gate keeps that bank's last good offers.
- Pan Asia timed out waiting for "network idle" (its page never goes quiet). It now waits for the DOM and then
  for the inline `arr_offers` list.
- **Banks that block GitHub's servers** (probe run, 13 Dec 2026):
  - Seylan sends cloud IPs a ~2 KB JavaScript challenge (HTTP 202, empty title). The adapter tries plain requests
    first; on the challenge it passes it once in Chrome (escalation step 2), then reads with Chrome's cookie and
    User-Agent, passing it again when the cookie expires (3 times in a full run). Full run on GitHub: ~11 min,
    343 offers (13 Dec 2026). Reading every page in Chrome instead would take ~60 min.
  - BOC, Nations Trust and Commercial Bank answer 403 at CloudFront to GitHub's IPs, for plain requests and
    Chrome alike, so a browser can't help. The GitHub run skips them (`--skip boc,ntb,commercial-bank`) and the
    laptop scrapes them: `scripts/laptop-scrape.ps1`, scheduled once with
    `powershell -ExecutionPolicy Bypass -File scripts\install-laptop-task.ps1` (daily 09:17, or when the PC is
    next on). Until then their last good offers stay on the site but don't refresh. Other fix: a proxy (step 3,
    paid) or asking the banks to allow us.
- Watch Turso's free 500M rows-read/month: every page view scans the offers table. If traffic grows, cache
  pages and clear the cache after each scrape.
- Vercel Hobby is for non-commercial use. Adding ads or affiliate links means moving to Pro or another host.
- To run a scrape from the laptop against Turso: load `.ENV` into the terminal first, or it writes to `db/local.db`.
- The `DATABASE_AUTH_TOKEN` repo secret was pasted without its first "e". `.github/scripts/check-db-secrets.cjs`
  repairs exactly that case (with a warning in the run) and tests the connection before scraping. Re-paste the
  secret to clear the warning.
