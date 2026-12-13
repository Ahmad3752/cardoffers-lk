import { CATEGORIES } from "@cardoffers/shared";
import Link from "next/link";
import { CardIcon, ChevronDownIcon, SearchIcon, XIcon } from "@/components/icons";
import { MerchantList } from "@/components/MerchantList";
import { CATEGORY_LABELS, groupByMerchant } from "@/lib/deals";
import { sortCards } from "@/lib/cards";
import { categoryCounts, enabledBanks, type Filters, findOffers, isCategory, pickerCards, todayColombo } from "@/lib/queries";

export const dynamic = "force-dynamic";

type Search = Record<string, string | string[] | undefined>;
const PAGE = 40;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() || undefined;

function readFilters(sp: Search): Filters {
  const q = one(sp.q);
  const category = one(sp.category);
  const kind = one(sp.kind);
  return {
    q,
    bank: one(sp.bank),
    card: one(sp.card),
    // Searching looks everywhere; browsing starts at dining.
    category: isCategory(category) ? category : category === "all" || q ? "all" : "dining",
    kind: kind === "credit" || kind === "debit" ? kind : undefined,
    today: one(sp.today) === "1",
  };
}

function hrefWith(f: Filters, change: Partial<Filters>): string {
  const next = { ...f, ...change };
  const p = new URLSearchParams();
  if (next.q) p.set("q", next.q);
  if (next.category) p.set("category", next.category);
  if (next.bank) p.set("bank", next.bank);
  if (next.card) p.set("card", next.card);
  if (next.kind) p.set("kind", next.kind);
  if (next.today) p.set("today", "1");
  const s = p.toString();
  return s ? `/?${s}` : "/";
}

export default async function Home({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const f = readFilters(sp);
  // Render a page of places at a time; the full list is ~1,000 places and megabytes of HTML.
  const shown = Math.min(Math.max(Number(one(sp.show)) || PAGE, PAGE), 2000);
  const [rows, counts, banks, allCards] = await Promise.all([findOffers(f), categoryCounts(f), enabledBanks(), pickerCards()]);
  const { date: today } = todayColombo();
  const groups = groupByMerchant(rows);
  const visible = groups.slice(0, shown);
  const bankNames = new Map(banks.map((b) => [b.id, b.shortName]));
  const total = [...counts.values()].reduce((a, b) => a + b, 0);
  const categories = CATEGORIES.filter((c) => counts.get(c));

  const cardName = f.card ? allCards.find((c) => c.id === f.card)?.name : undefined;
  const active: { label: string; href: string }[] = [
    f.q ? { label: `“${f.q}”`, href: hrefWith(f, { q: undefined }) } : undefined,
    f.bank ? { label: bankNames.get(f.bank) ?? f.bank, href: hrefWith(f, { bank: undefined }) } : undefined,
    f.card ? { label: cardName ?? "My card", href: hrefWith(f, { card: undefined }) } : undefined,
    f.kind ? { label: f.kind === "credit" ? "Credit cards" : "Debit cards", href: hrefWith(f, { kind: undefined }) } : undefined,
    f.today ? { label: "Valid today", href: hrefWith(f, { today: false }) } : undefined,
  ].filter((a): a is { label: string; href: string } => !!a);
  const filterCount = [f.bank, f.card, f.kind, f.today || undefined].filter(Boolean).length;

  return (
    <main>
      <section className="pt-8 pb-6 sm:pt-10">
        <h1 className="text-[2rem] leading-[1.1] font-bold tracking-tight text-balance sm:text-[2.75rem]">
          Which of my cards gets a discount here?
        </h1>
        <p className="mt-3 max-w-prose text-ink-soft">
          {active.length === 0 ? `${total.toLocaleString("en-LK")} live offers from ${banks.length} Sri Lankan banks, ` : `Offers from ${banks.length} Sri Lankan banks, `}
          checked against each bank&apos;s own website. Expired offers are never shown.
        </p>

        <form action="/" method="get" className="mt-6" role="search" aria-label="Find offers">
          <label htmlFor="q" className="mb-1.5 block text-sm font-bold">
            Shop, restaurant or hotel
          </label>
          <div className="flex gap-2">
            <div className="relative min-w-0 flex-1">
              <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-ink-soft" />
              <input
                id="q"
                name="q"
                type="search"
                defaultValue={f.q}
                placeholder="e.g. Keells or Pizza Hut"
                autoComplete="off"
                enterKeyHint="search"
                className="h-12 w-full rounded-xl border border-line bg-card pr-3 pl-11 text-base transition-colors duration-150 placeholder:text-ink-soft/80 hover:border-ink-soft focus:border-accent sm:text-lg"
              />
            </div>
            <button
              type="submit"
              className="h-12 shrink-0 rounded-xl bg-accent px-5 font-bold text-white transition-colors duration-150 hover:bg-accent-hover"
            >
              Search
            </button>
          </div>

          {/* Folded by default so results start high on a phone; opens itself when a filter is set. */}
          <details className="group mt-3 rounded-2xl border border-mist bg-card" open={filterCount > 0}>
            <summary className="flex min-h-12 items-center justify-between gap-3 rounded-2xl px-4 font-bold transition-colors duration-150 hover:bg-paper">
              <span className="inline-flex items-center gap-2">
                <CardIcon className="h-4 w-4 text-ink-soft" />
                Filter by bank, card or date
                {filterCount > 0 && (
                  <span className="rounded-full bg-accent px-2 text-xs leading-5 text-white">{filterCount}</span>
                )}
              </span>
              <ChevronDownIcon className="h-4 w-4 text-ink-soft transition-transform duration-200 group-open:rotate-180" />
            </summary>
          <fieldset className="border-t border-mist p-4">
            <legend className="sr-only">Filters</legend>
            {f.category && f.category !== "dining" && <input type="hidden" name="category" value={f.category} />}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="bank" className="mb-1 block text-sm font-bold">
                  Bank
                </label>
                <select id="bank" name="bank" defaultValue={f.bank ?? ""} className="select h-11 w-full rounded-lg border border-line bg-white px-3">
                  <option value="">All banks</option>
                  {banks.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="card" className="mb-1 block text-sm font-bold">
                  My card
                </label>
                <select id="card" name="card" defaultValue={f.card ?? ""} className="select h-11 w-full rounded-lg border border-line bg-white px-3">
                  <option value="">Any card</option>
                  {banks
                    .filter((b) => allCards.some((c) => c.bankId === b.id))
                    .map((b) => (
                      <optgroup key={b.id} label={b.name}>
                        {sortCards(allCards.filter((c) => c.bankId === b.id)).map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                </select>
              </div>
              <div>
                <label htmlFor="kind" className="mb-1 block text-sm font-bold">
                  Card type
                </label>
                <select id="kind" name="kind" defaultValue={f.kind ?? ""} className="select h-11 w-full rounded-lg border border-line bg-white px-3">
                  <option value="">Credit and debit</option>
                  <option value="credit">Credit cards</option>
                  <option value="debit">Debit cards</option>
                </select>
              </div>
              <div className="flex items-end gap-2">
                <label className="flex h-11 flex-1 items-center gap-2.5 rounded-lg border border-line bg-white px-3">
                  <input type="checkbox" name="today" value="1" defaultChecked={f.today} className="h-4 w-4 accent-accent" />
                  Valid today only
                </label>
                <button
                  type="submit"
                  className="h-11 shrink-0 rounded-lg bg-accent px-4 font-bold text-white transition-colors duration-150 hover:bg-accent-hover"
                >
                  Apply
                </button>
              </div>
            </div>
          </fieldset>
          </details>
        </form>

        {active.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-ink-soft">Showing:</span>
            {active.map((a) => (
              <Link
                key={a.label}
                href={a.href}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-accent-wash px-3 font-bold text-accent no-underline transition-colors duration-150 hover:bg-accent/15"
              >
                {a.label}
                <XIcon className="h-3.5 w-3.5" />
                <span className="sr-only">(remove this filter)</span>
              </Link>
            ))}
            <Link href={hrefWith({}, { category: f.category })} className="min-h-9 px-1 leading-9 text-accent underline-offset-4 hover:underline">
              Clear all
            </Link>
          </div>
        )}
      </section>

      {/* Phones: one row that scrolls sideways (fade shows there is more); wider screens: wrap. */}
      <nav aria-label="Categories" className="relative -mx-4 mb-5 sm:mx-0">
        <ul className="flex gap-2 overflow-x-auto px-4 pb-1 [mask-image:linear-gradient(to_right,black_85%,transparent)] [scrollbar-width:none] sm:flex-wrap sm:overflow-visible sm:px-0 sm:[mask-image:none]">
          <li className="shrink-0">
            <CategoryChip href={hrefWith(f, { category: "all" })} active={f.category === "all"} label="All" count={total} />
          </li>
          {categories.map((c) => (
            <li key={c} className="shrink-0">
              <CategoryChip href={hrefWith(f, { category: c })} active={f.category === c} label={CATEGORY_LABELS[c]} count={counts.get(c) ?? 0} />
            </li>
          ))}
        </ul>
      </nav>

      {groups.length > 0 ? (
        <>
          <p className="mb-3 text-sm text-ink-soft" aria-live="polite">
            {groups.length.toLocaleString("en-LK")} {groups.length === 1 ? "place" : "places"}, best deal first
            {f.today ? ", usable today" : ""}
          </p>
          <MerchantList groups={visible} bankNames={bankNames} today={today} />
          {groups.length > visible.length && (
            <Link
              href={`${hrefWith(f, {})}${hrefWith(f, {}).includes("?") ? "&" : "?"}show=${shown + PAGE}`}
              scroll={false}
              className="mt-6 flex min-h-12 items-center justify-center rounded-xl border border-line bg-card font-bold text-ink no-underline transition-colors duration-150 hover:border-ink-soft hover:bg-paper"
            >
              Show {Math.min(PAGE, groups.length - visible.length)} more places
            </Link>
          )}
        </>
      ) : (
        <div className="rounded-2xl border-2 border-dashed border-line bg-card px-5 py-10 text-center">
          <p className="text-lg font-bold">No live offers match{f.q ? ` “${f.q}”` : " these filters"}.</p>
          <p className="mx-auto mt-1 max-w-prose text-ink-soft">
            Try the shop&apos;s shorter name, or remove a filter.
          </p>
          <Link
            className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-accent px-5 font-bold text-white no-underline transition-colors duration-150 hover:bg-accent-hover"
            href={hrefWith({ q: f.q }, { category: "all" })}
          >
            Search all categories and banks
          </Link>
        </div>
      )}
    </main>
  );
}

function CategoryChip({ href, active, label, count }: { href: string; active: boolean; label: string; count: number }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 text-sm whitespace-nowrap no-underline transition-colors duration-150 ${
        active ? "border-accent-wash bg-accent-wash font-bold text-accent" : "border-line bg-card text-ink hover:border-ink-soft"
      }`}
    >
      {label}
      <span className={`tabular-nums ${active ? "text-accent/80" : "text-ink-soft"}`}>{count.toLocaleString("en-LK")}</span>
    </Link>
  );
}
