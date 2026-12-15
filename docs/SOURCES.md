# Bank sources

What is known about each bank's offers. **Verify every entry in DevTools before writing an adapter**
and update this file with what you find (endpoint, params, headers, pagination, fields, quirks).

Status: `todo` · `verified` · `adapter-done` · `blocked`

| Bank (id) | Offers page / endpoint | Type | Status |
|---|---|---|---|
| Sampath (`sampath`) | `https://www.sampath.lk/api/card-promotions` with headers `locale: en`, `platform: web` (no params = all offers) | JSON API | adapter-done (13 Dec 2026) |
| HNB (`hnb`) | `https://venus.hnb.lk/api/get_all_web_card_promos` (+ `get_web_card_promo?id=`, categories) | JSON API | adapter-done |
| DFCC (`dfcc`) | `https://www.dfcc.lk/cards/credit-card-offers/visa-offers`, `.../mastercard-offers` | Next.js page payload (not WordPress) | adapter-done |
| People's Bank (`peoples-bank`) | `https://www.peoplesbank.lk/promotion-category/<slug>/` (credit + debit on one page) | HTML (WordPress, REST API closed) | adapter-done |
| NDB (`ndb`) | `https://www.ndbbank.com/cards/card-offers` (+ `/offer-details/<id>`) | HTML, list + detail pages | adapter-done |
| Seylan (`seylan`) | `https://www.seylan.lk/promotions/cards/<category>?type[]=credit_card` (+ offer pages) | HTML, list + detail pages | adapter-done |
| Pan Asia (`pan-asia`) | `https://www.pabcbank.com/card-offers/` | HTML, inline `arr_offers` array, via headless Chrome | adapter-done (escalation step 2) |
| Union Bank (`union-bank`) | `https://www.unionb.com/credit-cards-offers/` (+ `/page/2/`) | HTML (WordPress `offer-category` pages + offer pages), via headless Chrome | adapter-done (escalation step 2) |
| Cargills (`cargills`) | `https://www.cargillsbank.com/products/cargills-bank-cards-promotions/`, `/products/mastercard-promotions/` | Poster images + PDFs | needs-ai-extraction |
| NSB (`nsb`) | `https://www.nsb.lk/category/card-offers/` (+ `/page/2/`, `/page/3/`) | HTML (WordPress posts) | adapter-done |
| Commercial Bank (`commercial-bank`) | `https://www.combank.lk/rewards-promotions` (+ offer pages) | HTML, browser User-Agent | adapter-done (escalation step 1) |
| BOC (`boc`) | `https://www.boc.lk/personal-banking/card-offers/<category>` (+ `?page=N` JSON) | HTML + site JSON | adapter-done |
| NTB / Amex (`ntb`) | `https://www.nationstrust.com/promotions` (cards; detail pages `/promotions/<slug>`) | HTML | adapter-done (list only) |
| HSBC (`hsbc`) | `https://www.hsbc.lk/credit-cards/offers/` (+ `/wine-and-dine`, `/local-holidays` …) | HTML | stuck (no offers page found) |
| Standard Chartered (`scb`) | `https://www.sc.com/lk/` offers pages | HTML / emails | no separate offers (cards serviced by DFCC) |

---

## Sampath — notes (checked 11 Dec 2026)

- The offers page `https://www.sampath.lk/sampath-cards/credit-card-offer?firstTab=hotels` (Nuxt app) calls:
  - `GET /api/card-promotions` → returned **real offers** when the page made the call
  - `GET /api/card-promotions?category=undefined&page_number=1&size=8` → `{"data":[],"page_number":1,"size":8,"total":0}`
  - `GET /api/offer-catergories` (sic) → `[]`
- A plain `fetch('/api/card-promotions')` from the console returned `{"data":[],"total":0}`, while the page's
  own first call returned data. **So the page sends something extra (a header or param).**
  → Open DevTools → Network → click the `card-promotions` request that has data → copy its
  **Request Headers** and full URL into this file. Look for headers like `language`, `locale`, `x-...`.
- Response shape: `{ data: Offer[], page_number, size, total }`. Fields seen on one offer:

| Field | Example / meaning |
|---|---|
| `id` | `3954` → use as `sourceId` |
| `company_name` | `"Cinnamon Bey Beruwala"` → merchant name |
| `category` | `"hotels"` (also dining, etc.) |
| `short_description` | eligible cards sentence (HTML entities like `&reg;`) |
| `short_discount` | `"Flash Offer"` / `"20%"`-style headline |
| `description` | HTML: main offer text, e.g. "20% Discount on Double & Triple room bookings…" |
| `discounts` | HTML version of the headline |
| `promotion_details` | HTML: booking/stay periods |
| `terms_and_conditions` | HTML numbered list |
| `display_on` / `expire_on` | **epoch milliseconds as strings**, e.g. `"1797445740000"` → validFrom / validUntil |
| `cards_new[]` | `{ title, description }` blocks: "Partner", "Booking Period", "Eligible Card Categories", "Promo Code", "Reservation Number"… |
| `image_url` | offer image |
| `city`, `location`, `partner`, `eligible_card_categories`, `discount` | often empty/null |
| `enable`, `delete_status` | filter: keep `enable === true && delete_status === false` |
| `seo_meta_title`, `calender_url`, `updated_at` | ignore / use `updated_at` for change detection |

- Percent is usually only in `description` text ("20% Discount on…") → use `parsePercent`.
- `sourceUrl`: `https://www.sampath.lk/sampath-cards/credit-card-offer?firstTab=<category>`

---

## HNB — notes (verified 11 Dec 2026)

- `www.hnb.lk` is a React app; `/static/js/main.*.js` defines the API base `https://venus.hnb.lk/api`.
  **No special headers needed**: plain GET with our honest User-Agent returns data.
- Endpoints:
  - `GET /get_all_card_promotion_categories` → `{ data: [{ id, category, isPublished, order, status }] }` (16 categories)
  - `GET /get_all_web_card_promos?page=<n>&limit=<n>` → `{ page, limit, total, totalPages, data: [...] }`
    (**1,320 offers** total; 293 with `&cardType=debit`)
    - `&cat=<categoryId>` filters by category (found by testing; `category=`, `categoryId=` are ignored)
    - list item: `{ id, title, thumb, merchant, cardType: "credit"|"debit", to: "YYYY-MM-DD", valid }`
  - `GET /get_web_card_promo?id=<id>` → `{ title, thumb, from, to, valid, cardType, content, merchant, assets }`
    - `content` is HTML with labelled sections: `Merchant:`, `Offer:`, `Period:`, `Eligibility:`,
      `Location:`, `Contact No:`, `Website:`, `Special Terms & Conditions:`, `HNB INSTALLMENT PROMOTION TERMS…:`
- Categories: Hotel, Travel, Dining, Shopping, Lifestyle, Online, Autocare, Other, Fashion, Hospitals, Jewellery,
  Education, Solar Solutions + membership programmes (Priority Circle, The Club, Club Elite — not merchant categories).
- Images: `https://assets.hnb.lk/atdi/<thumb>` (e.g. `merchants/ashadi-jewellers-logo.jpg`).
- No per-offer page on the site → `sourceUrl` = `https://www.hnb.lk/personal/promotions/card-promotions`.
- Quirks: `merchant` is sometimes a logo label ("HNB CC logo", "Pizza Hut New") → adapter takes "at X" from the title
  / strips " New". Caps and minimum spends are usually in the terms, not the offer text.
- A full run is ~1,340 requests (categories + lists + one detail per offer) ≈ 6–11 min at 2 req/host, 500 ms apart.

---

## DFCC — notes (checked 11 Dec 2026)

- **Not WordPress**: `/wp-json/` redirects (308). The site is Next.js (App Router); offers are **not** in the HTML
  and there is no client-side API call: they are embedded in the page's React Server Components payload
  (`self.__next_f.push([...])` script tags) as props such as `todayPromotionData` / `creditCardOffersData`.
- `/cards/card-offers` and `/cards/dfcc-card-offers/credit-card-offers` are hub pages (0 offers in payload).
  `/cards/dfcc-card-offers/today-promotions` contains `card-offers-block` blocks whose `children[].content` is:
  `{ offer_name, shop_category, category: "Credit Card", offercategory: "Visa Offers", cardType: "Visa",
  discount: { en: "10%" }, start_date, expire_date (ISO, UTC 18:29 = 23:59 Colombo), short_description: { en },
  linkpage: { en: "<slug>" }, show_offer_expiry, display_home }`. `linkpage` of the block points to
  `/cards/credit-card-offers/visa-offers` → the full lists are probably on the visa/mastercard offer pages.
- Images: `https://properties.dfcc.lk/dfccweb/uploads/<uuid>/<file>`.
- **Adapter done (11 Dec 2026), 153 offers** (117 Visa + 36 Mastercard). Each offer is a `card_offers_item` block in the
  page payload: `content.{offer_name, discount.en, discription.en, short_description.en, cardType, category}` plus
  `medias[0].uuid` (image = `properties.dfcc.lk/dfccweb/uploads/<uuid>`). Blocks appear twice in the payload: dedupe by `id`.
  The two list pages carry everything, so the 800 KB detail pages are not fetched.
- Dates: `start_date`/`expire_date` exist on only a few blocks (UTC, read in Colombo time). Otherwise the end date is only in
  free text in `short_description` ("Valid till 20th December 2026", "Every Thursday from 5 March 2026 to 4 February 2027"),
  read with `parseValidity`. A few say "21 Aug to 20 Jan" with no year: we take the next such date on or after today.
- No category field: guessed from name + text (still ~27 "other"). Many Visa offers are **overseas** (Thailand, Singapore, Malaysia,
  Taiwan) and some are perks (lounge access, tier upgrades), not discounts: those are offerType `other`.
- `/cards/debit-card-offers` has no offers in its payload, so DFCC debit offers are not scraped. Run time: about 1.5 s.

## People's Bank: notes (checked 11 Dec 2026)

- **Block escalation, step 1 (15 Dec 2026):** the scheduled run on 14 Dec got HTTP 403 (BigIP, 13-byte body) for our own User-Agent from a GitHub runner. A probe from a runner the next day: our User-Agent 403, a normal browser's User-Agent and headers 200 (full page), Chrome 200. The adapter now sends `BROWSER_HEADERS`; polite limits unchanged.

- WordPress, but `/wp-json/` answers **403**, so we do not use it. The public category pages are enough:
  `/promotion-category/<slug>/` lists **every** offer of the category (credit and debit together; `?cardType=` only filters,
  `/page/2/` repeats page 1) as `article.offer-card`. Slugs come from links on `/special-offers/` and on the category pages
  (restaurants, travel, clothing, leisure, online-stores, home-care-electronics, supermarkets, jewellers, shoes-leather, auto-mobile,
  others, entertainment, wellness, plus the network pages visa and mastercard).
- One card has everything, so no detail pages are fetched: `.discount-badge`, `.promo-short` (shop), the share button's
  `data-title` ("Shop – 30% Off – Credit", the suffix is the card kind), `data-description`, `data-location`,
  `data-start-display` / `data-end-display` ("December 31, 2026"), `data-permalink`, and `.offer-image img`.
- Quirks: some cards repeat the whole headline as the shop name; about 170 offers have no range, only named days such as
  "(28th, 29th November & 21st, 22nd December 2026)", which we keep in the description and end on the last day;
  many pictures are the bank's generic logo (dropped); "leisure" mixes hotels, spas and cinemas, so it is split by text.
- Slow site: about 20 s per category page, so a full run takes about 2.5 minutes. 539 offers.

## NDB: notes (checked 11 Dec 2026)

- `/cards/card-offers` lists all 198 offers as cards linking to `/cards/card-offers/offer-details/<id>`. Plain HTML.
- Card: banner and merchant-logo images, headline (`h5.card-title`), merchant (`p.card-title`), card text (`p.text-muted`), date line.
- Detail page (about 90 KB): breadcrumb category, "Offer valid period : ...", "Type:", **Special Conditions** (Minimum Bill, Maximum Discount,
  exclusions), then address and hotline. We fetch every detail page (about 1.5 minutes) because its validity is fresher than the list's.
- Installment offers carry "Maximum LKR 1 mn" in the conditions: a transaction limit, not a discount cap (`parseCapLkr` now ignores "mn" amounts).

## NSB: notes (checked 11 Dec 2026)

- WordPress; `/wp-json/` answers 500, so we read the public pages. Every offer is a blog post in `/category/card-offers/`
  (`/page/2/`, `/page/3/`, 22 posts in total). Posts are `.media-center-item` blocks: title (`h5`), excerpt and a "Read More" link.
- The excerpt is cut off, so every post is fetched (about 50 s in all): full text in `.media-center-content` (paragraphs and bullets) and
  the offer picture.
- Mostly old posts: validity is free text ("Offer period : 1st to 31st December 2025") read with `parseValidity`; most are already
  expired, and a few have no dates at all. Almost all are **debit card** offers. Low value, kept for completeness.

## Pan Asia and Union Bank: blocked on 11 Dec 2026, unblocked 13 Dec 2026 (see the sections below)

- **Pan Asia** (`https://www.pabcbank.com/card-offers/`): answers `307 Temporary Redirect` with a Sucuri Cloudproxy page ("You are being
  redirected... Javascript is required") instead of the offers. It only lets browsers that run its JavaScript test through.
- **Union Bank** (`https://www.unionb.com/credit-cards-offers/`, and its `/wp-json/`): answers 200 with a tiny Imperva/Incapsula page
  (`/_Incapsula_Resource`) that sets cookies and needs JavaScript. No offers in the response.
- Per our rules this is `blocked`: no running the challenge script, no faked browser. What would unlock it: the bank allowing our honest
  User-Agent (ask them), or a data feed from the bank. Until then both stay out of the app.

## Cargills Bank: needs-ai-extraction (checked 11 Dec 2026)

- `https://www.cargillsbank.com/products/cargills-bank-cards-promotions/` (and `/products/mastercard-promotions/`,
  `/christmas-offers-2026/`, `/promotions/`) are WordPress pages with anchors per category (Supermarkets, Dining, Clothing, Jewellery,
  Entertainment, Online, Travel, Education, Instalment Plans, Lodging, Balance Transfer, Others).
- The offers are **posters (JPG) with a "Terms and Conditions" PDF link underneath**; the pages hold no offer text at all
  (about 100 upload files on the main page, no percentages in the HTML). Nothing to read without OCR or a vision model.
- Samples saved in `scrapers/fixtures/cargills/samples/` (2 posters and 1 PDF). Plan: send each poster to Claude Haiku
  ("merchant, discount, valid until, cards"), keyed by the image URL so unchanged posters are not read twice.
- Unlock: the AI extraction step (not built yet).

## Bank of Ceylon: notes (checked 11 Dec 2026)

- Works from this machine (the old "403 from cloud" note came from another network). `/personal-banking/card-offers` links one page per
  category: travel-and-leisure, supermarkets, lifestyle, online, dining, health-beauty, automobile, plus the groupings zero-plans,
  mastercard-offers and visa-offers.
- Each category page shows 6 offers; the page's own "more offers" button calls the **same URL with `?page=N`** and gets JSON
  `{ "html": "<a class=product>...", "finish": bool }` (needs the `X-Requested-With: XMLHttpRequest` header it sends itself).
  Loop until `finish`. 68 offers over all categories (the main page lists the same 68).
- A card has everything (no detail pages): panel text ("UP TO" / "42% OFF*"), shop, `.location-name`, description (card types in prose:
  "for BOC Credit & Debit Cardholders"), "Expiration date" row, image on `s3.ap-southeast-1.amazonaws.com/static.boc.lk`, and the
  `/<category>/<shop>/product` link. No start dates.
- Network and plan pages repeat shop offers; we keep the copy from the shop category. About 16 s per run.

## Commercial Bank: blocked on 11 Dec 2026, unblocked 13 Dec 2026 (see below)

- `https://www.combank.lk/rewards-promotions` answers **403** from CloudFront ("ERROR: The request could not be satisfied. Request blocked").
  Our honest User-Agent is refused; per our rules the bank is `blocked` and we do not change the User-Agent or use a headless browser.
- Unlock: the bank allowing the `cardoffers-lk` User-Agent (ask them), or a feed from them.

## HSBC Sri Lanka: stuck (checked 11 Dec 2026)

- `https://www.hsbc.lk/` loads (Next.js) but every guessed offers page (`/credit-cards/offers/`, `/credit-cards/`, `/en-gb/credit-cards/...`) is a 404,
  and its `sitemap.xml` lists no card, offer or promotion pages. The home page links only a handful of products, none of them card offers.
- Nothing to scrape that we can find. Unlock: the real URL of HSBC's card offers page (if one exists) from the user.

## Standard Chartered Sri Lanka: no separate offers (checked 11 Dec 2026)

- `https://www.sc.com/lk/` is WordPress and its sitemaps (`post`, `page`, `category`) list no card-offer pages.
- Standard Chartered's Sri Lankan credit cards are now **serviced by DFCC Bank**: DFCC's offer text reads "Offer valid on DFCC Visa Credit Cards and
  Standard Chartered Visa Credit Cards now serviced by DFCC Bank". Those offers are already in the DFCC adapter's data, so nothing is lost.

## Nations Trust Bank: notes (checked 11 Dec 2026)

- Works from this machine (the old "403 from cloud" note was another network). `/promotions` is one plain HTML page with every offer as a
  `.promo-box` card (284 offers; the category buttons filter in the browser, so the server sends all of them). The bank's own
  "general terms" page appears in the same list and is skipped.
- A card has: picture, category tag, shop (`h6`), headline (`h5`, e.g. "25% Savings"), and a validity line ("Valid on 25 November 2026 &
  30 December 2026", "Valid from 11 to 20 December 2026").
- The detail pages (`/promotions/<slug>`) hold the eligible cards ("with American Express and Mastercard Credit Cards"), minimum bill, maximum
  saving and terms in `section.promotion-detail .description-block`. **But the bank answers 403 after about 100 detail requests** (it came back
  within minutes). Under our rules we stop, so the adapter reads the list only. Effect: no card types, caps or minimum bills for NTB offers
  (they show for every card, which is the safe side).
- TODO: read the detail pages slowly (one at a time, about 2 s apart) in a separate enrich step.

## Sampath: needs-user (checked 11 Dec 2026, second pass)

- The offers page is a Nuxt 2 app (Strapi-style API behind `https://www.sampath.lk/api`). From the page's own JavaScript:
  `GET /api/card-promotions?category=<value>&page_number=<n>&size=<4|8>` (default category `hotels`, `page_number` starts at 1;
  0 gives a 500). Categories come from `GET /api/offer-catergories`, which returns `[]` for us.
- Without extras the API answers `200 {"data":[],"page_number":1,"size":8,"total":100}` for `category=hotels` and `dining` (so offers exist:
  total is 100) and `total:0` for any other category value. The offers are **not** in the page's server-rendered HTML (`__NUXT__`
  has none of the `company_name` fields).
- Tried from this machine, all with `data: []`: `_locale=en`, `locale=en`, `Accept-Language: en`, size 8 / 50, other category values.
  `GET /api/card-offers-page` answers with `"locale":"si"`, which suggests the API serves per-language content and the page asks for something
  we do not send. We stopped here: no guessing at headers or spoofing the page's requests.
- **What the user must copy:** open `https://www.sampath.lk/sampath-cards/credit-card-offer?firstTab=hotels` in Chrome, DevTools, Network tab,
  filter Fetch/XHR, reload, click the `card-promotions?category=...` request that shows offers in Response, right-click, Copy, **Copy as cURL**.
  Paste it here **after deleting any `Cookie` header** (and any token). Also copy the `offer-catergories` response if it has content.
  With that, writing the adapter is quick: the response shape and field list are in the table above (`company_name`, `description`,
  `expire_on`, `cards_new[]`, ...).

## Seylan: notes (checked 11 Dec 2026)

- Laravel site. `/promotions/cards/<category>?type[]=credit_card` (or `debit_card`) lists **6 offers a page**; the number of pages is in the pager links
  (`&page=N`, written `&amp;page=N` in the HTML). Categories come from the links on `/promotions/cards?type[]=credit_card`
  (supermarket, dining, style, electronics, lifestyle, local-travel, overseas-travel, health, wellness, salon-spa, auto, solar, education, ...).
- A list card has: shop, a **cut-off** one-line summary ("Up to 25% off for Seylan Credit & Debit Cards..."), picture, and a "Read more" link.
  The "add to calendar" link holds placeholder dates (April 2023) on most cards: ignored.
- Each offer's own page (about 250 KB, 2 s) has the full headline (`p.h44`), **Details / Promotions** (the validity sentence: "Valid every Saturday
  until 26th December 2026", "15th November - 25th December 2026") and **Terms and Conditions** (card list, minimum bill, maximum discount,
  outlets). We fetch all 358 (two at a time): about 12 minutes for a full run.
- The same offer sits in several categories and in both card types: merged by URL, with every card type it was listed under (credit, debit).
- 358 offers: percent 190, installment 151 (0% plans), other 17. Most "Seylan cards" offers name Visa Gold / Platinum / Mastercard Titanium in the terms.

## Card list (`data/cards.json`): sources (11 Dec 2026)

One entry per card a person can pick: `id` (`<bankId>-<slug>`), `bankId`, `name`, `kind` (credit, debit, prepaid), optional `network` and `tier`.
Tiers, lowest first: classic, gold, titanium, platinum, signature, world, infinite, world-elite, corporate.

| Bank | Source | How complete |
|---|---|---|
| HNB | product pages in `https://www.hnb.lk/sitemap.xml` (`/personal/cards/hnb-credit-cards/...`, co-branded, affinity, corporate, `hnb-debit-card`) | all products; school/club affinity cards are one entry |
| Seylan | "Cards" menu on `https://www.seylan.lk` (7 credit, 7 debit, pre-paid and travel cards) | all products in the menu |
| NDB | `https://www.ndbbank.com/cards/credit-cards`, `/cards/debit-cards` (Platinum, Signature, Infinite tiers, debit) | tiers only; affinity cards not listed |
| DFCC, People's Bank, NSB, BOC, Nations Trust, Commercial Bank, Pan Asia, Union Bank, Sampath, Cargills | their card product pages could not be read from this machine (JavaScript pages or empty) | **generic only**: credit by network and one debit card; refine when someone checks the bank's cards page |

An offer names who it is for in `appliesTo` (all-credit, all-debit, all-cards or specific) plus `eligibilityUncertain`. `offer_cards` links each live offer
to the cards of its bank that get it; an offer that does not say stays linked to every card of its bank, and a "specific" offer that fits none of our
cards is linked to every card of the right kind, so no offer is hidden wrongly.

## Block escalation (owner decision, 13 Dec 2026)

The owner changed the scraping rules (CLAUDE.md): when a bank blocks our own User-Agent we escalate one step
at a time and use the lightest step that works. CAPTCHAs are never solved. Polite limits still apply.

| Bank | Step used | What blocks the honest client | What works |
|---|---|---|---|
| Commercial Bank | 1, browser User-Agent | CloudFront 403 on our User-Agent | `BROWSER_HEADERS` in `lib/http.ts` |
| Pan Asia | 2, real browser | Sucuri JavaScript challenge (307 page) | `lib/browser.ts` (headless installed Chrome) |
| Union Bank | 2, real browser | Imperva/Incapsula JavaScript challenge (also on `/wp-json/`) | `lib/browser.ts` |

## Commercial Bank: notes (13 Dec 2026)

- List: `https://www.combank.lk/rewards-promotions`, one page with all 118 offers as `a.reward` cards: badge
  ("Up to 30% Off" or "Best Offer"), category label, title (`h3`), validity (`.valid-date`). The category is the URL's
  first segment: `/rewards-promotion/<category>/<slug>`.
- Offer page: validity in `.news-banner-content .prominent`, terms as `.editor-content` list items, big picture.
- **Rate limit:** CloudFront answers 403 after about 75 quick requests from one IP and lifts within minutes. The adapter
  waits 2.5 s extra before each offer page and stops asking for offer pages after the first 403; those offers keep the
  list card data (no terms). The fixture has 44 such offers on purpose.
- Merchant: taken from the title ("... at X with ComBank", "with X using ComBank", "using the X App"); otherwise the title.
- Sitemaps (`/sitemap-content.xml`) do not list offers.

## Pan Asia: notes (13 Dec 2026)

- `https://www.pabcbank.com/card-offers/` loaded in headless Chrome passes the Sucuri challenge.
- The page has an inline `var arr_offers = [{ cat, img, text, date, backtext, offer_type: [...] }, ...]` with all 159
  offers. We read it with a regex as data and never run the bank's script. `cat` ids are the filter buttons
  (4 Hotel, 8 Healthcare, 9 Fashion, 10 Jewellery, 12 Restaurants, 13 Lifestyle, 14 Automobile, 15 Online, 16 Other,
  17 Privilege Banking, 18 Supermarkets, 19 BizClass). `offer_type` is "Credit card" and/or "Debit card".
- No per-offer pages: every offer's `sourceUrl` is the offers page. Merchant comes from the first sentence ("at X",
  "with X", "from X"), else the picture's file name. Ids come from the picture's file name.

## Union Bank: notes (13 Dec 2026)

- Headless Chrome passes the Imperva challenge for pages. Calls to `/wp-json/` made from the page are challenged too,
  so only HTML is used.
- Category pages are linked from `/credit-cards-offers/`: `/offer-category/<slug>/` (paged with `a.next`). Cards are
  `.single-offer`: name (`h3`), value (`.offer-val`), dates (`.offer-content p`), logo. The same offer can sit in
  several categories; the adapter merges by URL.
- Offer page `/offer/<slug>/`: key points in `.single-offer-description li` (value per card kind, which cards, cap,
  dates), terms in `.termsnconditions li`.
- `/debit-card-offers/` is an old static list of logos (2018 to 2020) with no dates, so it is not used.

## Sampath: solved (13 Dec 2026)

- The API answers `{"data":[],"total":N}` to plain requests. Watching the page's own calls in Chrome showed the
  front end sends two extra headers: **`locale: en`** and **`platform: web`**. With them, our normal request (honest
  User-Agent, no cookies, no token) gets the data.
- `GET /api/card-promotions` with no query returns every live offer in one response (183 records, ~2.3 MB).
  `?category=<tab>&page_number=N&size=8` is the paged version the page uses.
- Fields: `id`, `company_name`, `category` (tab: hotels, dining, online, fashion, super_markets,
  health_and_insurance, Electronics_and_Furniture, travel_and_leisure, Other, VISA_Offers, Mastercard_Offers,
  Premium_Offers, wepay), `short_discount`, `description`, `promotion_details`, `terms_and_conditions` (HTML),
  `display_on` / `expire_on` (epoch ms, text), `city`, `image_url`, `cards_new` (labelled facts: Partner, Location,
  Promotion Period, Eligible Card Categories, ...).
- The same offer is posted once per tab (one plan 13 times). The adapter keeps one per name + description + end date,
  the lowest id; an offer on more than two tabs gets no tab category.
- Headless Chrome is rejected by Sampath's firewall ("Request Rejected") unless it uses a normal User-Agent; the
  adapter does not need a browser at all.
- The slcardoffers.com fallback is no longer used for Sampath (it had 103 offers, last checked 9 Nov 2026).

---

## Rules reminder

Polite rate limits, honest User-Agent, no bot-evasion. A 403 means we stop and mark `blocked`.
