# Build plan

Do the steps in order. Each step lists what to build and how to know it's done.
Tick the boxes as you go and commit at the end of every step.

---

## Step 0 — Git (do once)

- [x] `git init`, `git branch -M main`, remote `https://github.com/Ahmad3752/cardoffers-lk.git`
- [x] `.gitignore`: `node_modules`, `db/*.db`, `scrapers/.raw`, `.next`, `.env*`
- [x] First commit with `CLAUDE.md` and `docs/`, push

---

## Step 1 — Monorepo scaffold

- [x] Root `package.json` with npm workspaces: `packages/*`, `scrapers`, `db`, `app`
- [x] `tsconfig.base.json` (strict, ES2022, moduleResolution bundler), per-package tsconfigs
- [x] Vitest at the root; scripts: `test`, `typecheck`, `scrape`, `db:push`, `dev`
- [x] `.nvmrc` = 22

**Done when:** `npm install && npm run typecheck && npm test` all pass (with one dummy test).

---

## Step 2 — Shared types (`packages/shared`)

Zod schemas + inferred types:

```ts
Bank      { id, name, shortName, websiteUrl }
Card      { id, bankId, name, kind: 'credit'|'debit'|'prepaid', network?: 'visa'|'mastercard'|'amex'|'unionpay'|'jcb',
            tier?: 'classic'|'gold'|'platinum'|'signature'|'infinite'|'world'|'premium'|'corporate' }
Merchant  { id, name, normalizedName, category, city?, address?, lat?, lng? }

Category  = 'dining'|'hotels'|'travel'|'supermarket'|'fashion'|'electronics'|'home'|'health'|'leisure'|'online'|'fuel'|'automotive'|'other'
OfferType = 'percent'|'fixed'|'bogo'|'installment'|'cashback'|'other'
Day       = 'mon'|'tue'|'wed'|'thu'|'fri'|'sat'|'sun'

Offer {
  id                // stable: `${bankId}-${sourceId}` or hash
  bankId, sourceId, merchantName, category,
  title, description, terms?,           // plain text, HTML stripped
  offerType, value?: number,            // 20 for 20%, 5000 for Rs 5,000 off, 12 for 12-month installment
  capLkr?, minSpendLkr?, days: Day[] | 'all',
  cardKinds: ('credit'|'debit')[], cardNetworks: [], cardTiers: [],
  eligibilityText?,                     // raw "eligible cards" sentence
  city?, location?, validFrom?, validUntil?,
  imageUrl?, sourceUrl, firstSeen, lastSeen, rawHash
}
```

Normalizers (each with unit tests):
- [x] `stripHtml(html)` → clean text (decode entities, collapse whitespace, keep line breaks)
- [x] `parseCategory(text)` → Category
- [x] `parsePercent / parseCapLkr / parseMinSpend` from text ("20% off", "max Rs. 5,000", "bills above Rs 2,500")
- [x] `parseDays(text)` ("every Friday", "weekends", "Mon to Thu")
- [x] `parseCards(text)` → kinds, networks, tiers ("Visa Infinite", "Platinum Mastercard credit")
- [x] `parseDate` for formats seen in SOURCES.md (epoch-ms strings, "31st December 2026", "2026-12-31")

**Done when:** normalizer tests pass with at least 5 real-looking examples each.

---

## Step 3 — Database (`db/`)

Drizzle tables: `banks`, `cards`, `merchants`, `offers`, `offer_cards` (offer↔card), `scrape_runs`
(`id, bankId, startedAt, finishedAt, status: ok|failed|blocked, offersFound, offersSaved, error`).

- [x] `db/schema.ts`, `db/client.ts` (reads `DATABASE_URL`, default `file:db/local.db`)
- [x] `npm run db:push` creates the tables
- [x] Seed the `banks` table from `docs/SOURCES.md`

**Done when:** `npm run db:push` works and the banks are in the DB.

---

## Step 4 — Adapter contract + pipeline

```ts
// scrapers/src/adapters/types.ts
export interface BankAdapter {
  bankId: string;
  fetchRaw(ctx: FetchCtx): Promise<unknown[]>;     // network only
  toOffers(raw: unknown[], now: Date): Offer[];    // pure mapping, no network
}
```

- [x] `lib/http.ts`: polite fetch (UA, concurrency 2/host, delay, retries, timeout 30s), saves raw to `.raw/`
- [x] `pipeline/run-all.ts`: CLI flags `--only <ids>`, `--from-fixtures` (use fixtures instead of network)
- [x] `pipeline/sanity.ts`: the gate from CLAUDE.md
- [x] `pipeline/save.ts`: upsert offers by id, update `lastSeen`, mark offers missing from a good run as removed
- [x] Print a summary table at the end: bank | status | found | new | updated | removed | ms

**Done when:** `npm run scrape -- --from-fixtures` runs end to end (with the first adapter from Step 5).

> Done 11 Dec 2026 with **HNB** as the first adapter (its API needs no browser headers; Sampath does).

---

## Step 5 — First adapter: Sampath (JSON API)

See `docs/SOURCES.md → Sampath`. The site loads offers from `/api/card-promotions`.

- [ ] Open https://www.sampath.lk/sampath-cards/credit-card-offer in Chrome → DevTools → Network → Fetch/XHR.
      Find the `card-promotions` request that returns offers. **Note its exact query params and request headers**
      (a plain request to the same URL returned `{"data":[],"total":0}` in testing, so something is required).
      Write what you find into SOURCES.md.
- [ ] Save one real response to `scrapers/fixtures/sampath/card-promotions.json`
- [ ] `adapters/sampath.ts`: paginate if needed; map fields (see SOURCES.md field list)
- [ ] Test: fixture → offers; check count > 0, one known offer's merchant/category/expiry/percent

**Done when:** `npm run scrape -- --only sampath` saves real Sampath offers to the DB.

---

## Step 6 — Second adapter: HNB (JSON API)

- [x] Same process with `https://venus.hnb.lk/api/get_all_web_card_promos?page=1&limit=2000`
      (verify in DevTools from https://www.hnb.lk card promotions page; record params/headers/fields in SOURCES.md)
- [x] Fixture + adapter + test

**Done when:** HNB + Sampath both scrape; summary shows both.

---

## Step 7 — Web app v1 (`app/`)

- [x] Next.js + Tailwind, reads DB via `db/client.ts`
- [x] `/` — deals list, **one row per merchant** (best deal first, "N more deals" expands)
      Filters (URL query params): bank, category, card kind (credit/debit), "valid today". Default category: dining.
- [x] Each deal shows: bank, % / value, cap, min spend, days, eligible cards, expiry, link "View at bank"
- [x] `/offers/[id]` — full details + terms
- [x] `/banks/[id]` — that bank's offers + last successful scrape time
- [x] Mobile-first layout

**Done when:** `npm run dev` shows real Sampath + HNB offers, filters work, expired offers never appear.

> 11 Dec 2026: works with real **HNB** offers (1,282 live); filters and search checked; the 3 expired offers
> are hidden from lists and their detail pages 404. Waiting on Sampath (Step 5) for the second bank.

---

## Step 8 — HTML banks (cheerio)

One at a time, each with fixture + test: **DFCC → People's Bank → NDB → Seylan → Pan Asia → Union → Cargills → NSB**.
For each: check DevTools first for a JSON endpoint; only parse HTML if there is none.

---

## Step 9 — Blocked banks

Commercial Bank, BOC, NTB returned HTTP 403 to a cloud scraper elsewhere. Try from your own machine.
If still blocked: follow the escalation steps in CLAUDE.md (13 Dec 2026). Note the step used in SOURCES.md.

---

## Later (not now)

- Merchant matching across banks (same restaurant → one merchant row)
- "My cards" (saved in localStorage) → show only my offers
- Claude Haiku extraction for poster/PDF offers
- [x] Daily cron: GitHub Actions (`.github/workflows/scrape.yml`), done 13 Dec 2026 (see PROGRESS.md → Deployment)
- Postgres (only if Turso stops fitting)
- SEO landing pages, analytics (PostHog), alerts
