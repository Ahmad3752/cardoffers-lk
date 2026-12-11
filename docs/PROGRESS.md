# Progress: all banks run

Started 2026-12-11. Plan: `docs/ALL_BANKS.md`. If a session ends, the next one continues from this table.

| Bank | Status | Offers | Notes | Needs user? |
|---|---|---|---|---|
| HNB | done | 1282 | JSON API, adapter finished before this run | no |
| DFCC | done | 153 | RSC payload of the Visa + Mastercard pages; no debit offers found; ~27 offers fall in category other | no |
| People's Bank | done | 539 | category pages (credit + debit); REST API 403 so not used; ~2.5 min run | no |
| NDB | done | 198 | list page + 198 detail pages (~1.7 min run) | no |
| Seylan | done | 358 | category pages (credit+debit) + 358 offer pages for dates and terms (~12 min run) | no |
| Pan Asia | blocked | 0 | Sucuri JavaScript challenge (307 'You are being redirected') instead of the page | no |
| Union Bank | blocked | 0 | Imperva/Incapsula JavaScript challenge, no offers in the response | no |
| Cargills | needs-ai-extraction | 0 | Offers are poster images + T&C PDFs, no text in the HTML; samples in fixtures/cargills/samples | no (needs AI extraction, built later) |
| NSB | done | 22 | WordPress posts + post pages; mostly expired debit offers; REST API 500 so not used | no |
| HSBC | stuck | 0 | offers page URL not found: guessed URLs 404, sitemap has no card pages | no |
| Standard Chartered | stuck | 0 | no offers pages; its Sri Lankan cards are serviced by DFCC, so those offers are in the DFCC data | no |
| Commercial Bank | blocked | 0 | CloudFront 403 'Request blocked' for our honest User-Agent | no |
| BOC | done | 68 | category pages + the site's own ?page=N JSON (6 per page); ~16 s run | no |
| Nations Trust | done | 284 | list page only: detail pages answer 403 after ~100 requests, so no card types/caps yet (TODO slow enrich) | no |
| Sampath | needs-user | 0 | API returns data:[] (total 100) without something the browser sends; steps for the user in SOURCES.md | yes |

Card picker: todo.  Final checks: todo.
