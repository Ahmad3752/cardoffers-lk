import { CATEGORIES } from "@cardoffers/shared";
import Link from "next/link";
import { SearchIcon } from "@/components/icons";
import { FilterForm } from "@/components/FilterForm";
import { MerchantList } from "@/components/MerchantList";
import { sortCards } from "@/lib/cards";
import { CATEGORY_LABELS, groupByMerchant, SORT_LABELS, type SortKey, sortGroups } from "@/lib/deals";
import { categoryCounts, enabledBanks, findOffers, pickerCards, todayColombo } from "@/lib/queries";
import { cardValue, hrefWith, readQuery, type Search } from "@/lib/search";

export const dynamic = "force-dynamic";

const PAGE = 40;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() || undefined;
const SORT_SUMMARY: Record<SortKey, string> = { best: "best deal first", ending: "ending soonest first", name: "A to Z" };

export default async function Home({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const query = readQuery(sp);
  const [banks, allCards] = await Promise.all([enabledBanks(), pickerCards()]);
  // A card from another bank than the one picked (an old link) is dropped, not combined into "no results".
  const cardBank = query.card ? allCards.find((c) => c.id === query.card)?.bankId : undefined;
  const f = query.card && query.bank && cardBank !== query.bank ? { ...query, card: undefined } : query;

  // Render a page of places at a time; the full list is ~1,000 places and megabytes of HTML.
  const shown = Math.min(Math.max(Number(one(sp.show)) || PAGE, PAGE), 2000);
  const [rows, counts] = await Promise.all([findOffers(f), categoryCounts(f)]);
  const { date: today } = todayColombo();
  const groups = sortGroups(groupByMerchant(rows), f.sort);
  const visible = groups.slice(0, shown);
  const bankNames = new Map(banks.map((b) => [b.id, b.shortName]));
  const total = [...counts.values()].reduce((a, b) => a + b, 0);
  const categories = CATEGORIES.filter((c) => counts.get(c) || c === f.category);
  const bank = f.bank ? banks.find((b) => b.id === f.bank) : undefined;
  const cardBanks = (bank ? [bank] : banks).filter((b) => allCards.some((c) => c.bankId === b.id));
  const filtered = !!(f.q || f.bank || f.card || f.kind);
  const categoryName = f.category === "all" ? "all categories" : CATEGORY_LABELS[f.category as keyof typeof CATEGORY_LABELS];

  return (
    <main>
      <section className="pt-7 pb-5 sm:pt-9">
        <h1 className="text-[1.75rem] leading-[1.15] font-bold tracking-tight text-balance sm:text-[2rem]">
          Which of my cards gets a discount here?
        </h1>
        <p className="mt-2 max-w-prose text-ink-soft">
          {filtered ? "Offers" : `${total.toLocaleString("en-LK")} live offers`} from {banks.length} Sri Lankan banks, checked
          against each bank&apos;s own website. Expired offers are never shown.
        </p>

        {/* Keyed by the URL so the dropdowns show the current filters after any navigation. */}
        <div className="mt-5">
          <FilterForm key={hrefWith(f, {})}>
            <label htmlFor="q" className="sr-only">
              Shop, restaurant or hotel
            </label>
            <div className="relative">
              <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-ink-soft" />
              <input
                id="q"
                name="q"
                type="search"
                defaultValue={f.q}
                placeholder="Search a shop, restaurant or hotel"
                autoComplete="off"
                enterKeyHint="search"
                className="h-12 w-full rounded-xl border border-line bg-card pr-3 pl-11 text-base transition-colors duration-150 placeholder:text-ink-soft/80 hover:border-ink-soft focus:border-accent sm:text-lg"
              />
              <button type="submit" className="sr-only">
                Search
              </button>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              <Dropdown id="category" label="Category" className="col-span-2 sm:col-span-1">
                <select id="category" name="category" defaultValue={f.category} className={selectClass(true)}>
                  <option value="all">All ({total.toLocaleString("en-LK")})</option>
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {CATEGORY_LABELS[c]} ({(counts.get(c) ?? 0).toLocaleString("en-LK")})
                    </option>
                  ))}
                </select>
              </Dropdown>
              <Dropdown id="bank" label="Bank">
                <select id="bank" name="bank" defaultValue={f.bank ?? ""} className={selectClass(!!f.bank)}>
                  <option value="">All banks</option>
                  {banks.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </Dropdown>
              <Dropdown id="card" label={bank ? `Your ${bank.shortName} card` : "Your card"}>
                <select id="card" name="card" defaultValue={cardValue(f)} className={selectClass(!!(f.card || f.kind))}>
                  <option value="">{bank ? `All ${bank.shortName} cards` : "Any card"}</option>
                  <option value="credit">Any credit card</option>
                  <option value="debit">Any debit card</option>
                  {cardBanks.map((b) => (
                    <optgroup key={b.id} label={b.name}>
                      {sortCards(allCards.filter((c) => c.bankId === b.id)).map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </Dropdown>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <p className="text-sm text-ink-soft" aria-live="polite">
                {groups.length.toLocaleString("en-LK")} {groups.length === 1 ? "place" : "places"} in {categoryName}
                {bank ? ` with a ${bank.shortName} deal` : ""}, {SORT_SUMMARY[f.sort]}
                {filtered && (
                  <>
                    {" · "}
                    <Link href={hrefWith({}, { category: f.category })} className="text-accent underline-offset-4 hover:underline">
                      Clear filters
                    </Link>
                  </>
                )}
              </p>
              <div className="flex items-center gap-2">
                <label htmlFor="sort" className="text-sm text-ink-soft">
                  Sort
                </label>
                <select id="sort" name="sort" defaultValue={f.sort} className="select h-10 rounded-lg border border-line bg-card pl-3 text-sm transition-colors duration-150 hover:border-ink-soft">
                    {(Object.keys(SORT_LABELS) as SortKey[]).map((k) => (
                      <option key={k} value={k}>
                        {SORT_LABELS[k]}
                      </option>
                    ))}
                </select>
                <noscript>
                  <button type="submit" className="h-10 rounded-lg bg-accent px-3 text-sm font-bold text-white">
                    Apply
                  </button>
                </noscript>
              </div>
            </div>
          </FilterForm>
        </div>
      </section>

      {groups.length > 0 ? (
        <>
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

function selectClass(active: boolean): string {
  return `select h-12 w-full truncate rounded-xl border pl-3.5 text-base transition-colors duration-150 ${
    active ? "border-accent bg-accent-wash font-bold text-accent-hover" : "border-line bg-card text-ink hover:border-ink-soft"
  }`;
}

function Dropdown({ id, label, className, children }: { id: string; label: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={`min-w-0 ${className ?? ""}`}>
      <label htmlFor={id} className="mb-1 ml-0.5 block text-[0.8125rem] font-bold text-ink-soft">
        {label}
      </label>
      {children}
    </div>
  );
}
