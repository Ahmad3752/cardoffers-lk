# All banks in one run

Goal: a working adapter for **every bank in `db/seed-banks.ts`** that can be scraped, plus the card
picker, without stopping to ask questions. The user will handle what needs them at the end.

Follow `CLAUDE.md` rules throughout (polite scraping, the escalation steps for blocks, fixtures + tests, small commits).

## How to run

1. Create `docs/PROGRESS.md` first: a table with one row per bank
   (`bank | status | offers | notes | needs user?`) and keep it updated after **every** bank.
   If the session runs out of context, the next session continues from this file.
2. Work through the banks in this order, one at a time:

   1. DFCC (finish if in progress)
   2. People's Bank
   3. NDB
   4. Seylan
   5. Pan Asia
   6. Union Bank
   7. Cargills
   8. NSB
   9. HSBC
   10. Standard Chartered
   11. Commercial Bank
   12. BOC
   13. Nations Trust (NTB)
   14. Sampath (last, see below)

3. For **each** bank:
   - Fetch the offers page from this machine. Look for a JSON source first (API calls in the page,
     Next.js `__NEXT_DATA__` / RSC payload, WordPress `/wp-json/wp/v2/...`, embedded JSON),
     and parse HTML only if there is none. Follow listing → detail pages where offers need it.
   - Save a trimmed real response to `scrapers/fixtures/<bank>/`.
   - Write `scrapers/src/adapters/<bank>.ts` using the shared parsers. Add new parsing to
     `packages/shared` (with tests), never bank-specific hacks in the adapter if it's generic.
   - Test: fixture → offers; check the count and 2–3 known offers (merchant, category, %, expiry).
   - Run it live once: `npm run scrape -- --only <bank>`. Check the summary.
   - Update `docs/SOURCES.md` (endpoint, type, fields, quirks) and `docs/PROGRESS.md`.
   - Commit: `feat(scrapers): <bank> adapter (<N> offers)`.
   - **Time-box: if a bank isn't working after a reasonable effort, mark it `stuck` in
     PROGRESS.md with what you tried and move to the next bank. Don't loop on one bank.**

4. Rules for problems:
   - **HTTP 403 / challenge page** → follow the escalation steps in CLAUDE.md (browser User-Agent, then a real
     browser). CAPTCHA → mark `blocked`, write what you saw, move on.
   - **Offers only in images or PDFs** → mark `needs-ai-extraction`, save 2 sample files in
     fixtures, move on. (We add Claude Haiku extraction later.)
   - **Needs a header/param you can't find** → mark `needs-user`, write exactly what the user
     should copy from Chrome DevTools, move on.
   - **Sampath:** the `/api/card-promotions` call returns data only with something the browser sends.
     Try what you can see from this machine (page source, query params). If it still returns
     `"total":0`, mark `needs-user` and write the DevTools steps (Network → Fetch/XHR → the
     `card-promotions` request with data → Copy as cURL, cookies removed).

5. After all banks: **card picker**
   - `data/cards.json`: for every bank with a working adapter, list its cards from the bank's
     official cards page (id, bankId, name, kind credit/debit, network, tier). Source URLs in SOURCES.md.
     Tiers in order: classic, gold, titanium, platinum, signature, world, infinite, world-elite, corporate.
   - Improve `parseCards`: each offer gets `appliesTo` = all-credit | all-debit | all-cards | specific
     tiers/networks. 10+ tests from real eligibility text. When unsure, keep the offer visible and set
     `eligibilityUncertain = true`. Never hide an offer wrongly.
   - Fill `offer_cards`; add a "Card" dropdown after "Bank" (debit first, then credit, lowest tier first).
   - Commit.

6. Final checks: `npm run typecheck`, `npm test`, `npm run scrape` (all banks), `npm run build` for the app.
   Fix anything red.

7. **Final report** (write it to `docs/PROGRESS.md` and show it in chat):
   - Table: bank | status | live offers | source type
   - Total offers, offers by category, credit vs debit
   - **"What the user must do"**: a short numbered list (Sampath headers, any `needs-user` banks, etc.)
   - Banks marked blocked / needs-ai-extraction, and what would unlock them
