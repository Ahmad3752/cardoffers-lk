# cardoffers-lk

Sri Lanka bank-card offers aggregator. Collects credit/debit card offers (dining, hotels, shopping…)
from Sri Lankan banks' public websites, normalizes them into one schema, stores them in SQLite, and
shows them in a fast web app: "which of my cards gets a discount here?"

Read `docs/PLAN.md` for the build steps and `docs/SOURCES.md` for what is known about each bank.
Work through `docs/PLAN.md` **one step at a time**, in order. After each step: run the checks,
tick the step's boxes in `docs/PLAN.md`, and commit.

## Stack (do not change without asking)

- **TypeScript everywhere**, Node 22, npm workspaces (monorepo)
- **Scrapers:** Node CLI, native `fetch`, `cheerio` for HTML, `zod` for validation
- **Database:** SQLite via **Drizzle ORM** + `@libsql/client` (file `db/local.db`, gitignored).
  Must stay portable to Postgres later (avoid SQLite-only features).
- **Web app:** Next.js (App Router) + Tailwind CSS, reads the DB in server components
- **Tests:** Vitest; scrapers are tested offline against saved fixtures
- **No AI extraction yet.** JSON APIs and HTML first. Claude Haiku for poster/PDF offers comes later.

## Repo layout

```
packages/shared/     types + zod schemas (Bank, Card, Merchant, Offer), normalizers (category, card tier, dates)
scrapers/
  src/adapters/      one file per bank: sampath.ts, hnb.ts, dfcc.ts, ...  (+ types.ts with BankAdapter)
  src/pipeline/      run-all.ts, normalize.ts, match.ts, sanity.ts, save.ts
  src/lib/           http.ts (polite fetch), html.ts (strip/clean HTML), dates.ts
  fixtures/          saved real responses per bank (used by tests)
  test/
db/
  schema.ts          Drizzle tables
  client.ts          db connection
  migrations/
app/                 Next.js site
docs/                PLAN.md, SOURCES.md
```

## Commands (create these in Step 1)

```
npm install
npm run db:push          # create/update tables in db/local.db
npm run scrape           # all enabled banks
npm run scrape -- --only sampath
npm test
npm run typecheck
npm run dev              # web app on http://localhost:3000
```

## Data rules

- Every offer keeps `sourceUrl` (link back to the bank page). The bank is the authority.
- **Never show expired offers** (`validUntil < today`). Offers with no end date are shown with a
  "no end date stated" label.
- Store money as integers in LKR. Store dates as ISO `YYYY-MM-DD`.
- Strip all HTML from bank text before storing (`description`, `terms`). Render as text, never as HTML.
- Keep the raw response for each run in `scrapers/.raw/<bank>/<date>.json` (gitignored) for debugging.
- `rawHash` = hash of the normalized offer content; unchanged offers only update `lastSeen`.

## Scraping rules (important)

- Polite: max 2 concurrent requests per host, 500ms+ between requests, retry with backoff (max 3).
- Default User-Agent: `cardoffers-lk/0.1 (+https://github.com/Ahmad3752/cardoffers-lk)`.
- If a bank blocks that (owner decision, 13 Dec 2026), escalate one step at a time and use the lightest
  step that works, per bank, written down in `docs/SOURCES.md`:
  1. a normal browser User-Agent and headers;
  2. a real browser (Playwright, installed Chrome) to pass a JavaScript challenge;
  3. a proxy, only if the bank blocks our IP (not set up yet).
  Never solve CAPTCHAs. Keep the polite limits above at every step.
- Only public pages. Other aggregators' public pages (e.g. slcardoffers.com) may be used as a fallback
  source for a bank we cannot read directly; mark those offers with the aggregator as `source`.
- One bank failing must never stop the others.

## Sanity gate (per bank, per run)

A bank's run **fails** if: it throws after 3 retries, zod validation rejects >20% of offers,
it returns 0 offers, or the count drops >60% vs. its last good run.
On failure: keep its last good offers in the DB, record the failure in `scrape_runs`, continue.

## Code style

- Small pure functions; adapters only fetch + map, all shared cleaning lives in `packages/shared`.
- Every adapter has a test that runs against its fixture and checks a few known offers.
- No placeholder logic without a `// TODO:` that says what is missing.
- Commit messages: `feat(scrapers): ...`, `feat(app): ...`, `fix: ...`, `chore: ...`.
