import { CATEGORIES } from "@cardoffers/shared";
import Link from "next/link";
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

  return (
    <main>
      <section className="pt-6 pb-6">
        <h1 className="text-[2rem] leading-[1.1] font-bold tracking-tight text-balance sm:text-[2.5rem]">
          Which of my cards gets a discount here?
        </h1>
        <p className="mt-2 text-ink-soft">
          {total.toLocaleString("en-LK")} live offers from {banks.map((b) => b.shortName).join(", ") || "Sri Lankan banks"}.
          Expired offers are never shown.
        </p>

        <form action="/" method="get" className="mt-6" role="search">
          <label htmlFor="q" className="sr-only">
            Shop, restaurant or hotel
          </label>
          <div className="flex gap-2">
            <input
              id="q"
              name="q"
              type="search"
              defaultValue={f.q}
              placeholder="Shop or restaurant"
              autoComplete="off"
              enterKeyHint="search"
              className="min-w-0 flex-1 rounded-xl border-2 border-ink bg-white px-4 py-3 text-lg placeholder:text-ink-soft/70"
            />
            <button type="submit" className="rounded-xl bg-ink px-5 py-3 font-bold text-paper hover:bg-ink/90">
              Search
            </button>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            {f.category && f.category !== "dining" && <input type="hidden" name="category" value={f.category} />}
            <label className="sr-only" htmlFor="bank">
              Bank
            </label>
            <select id="bank" name="bank" defaultValue={f.bank ?? ""} className="rounded-lg border border-mist bg-white px-2 py-2">
              <option value="">All banks</option>
              {banks.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
            <label className="sr-only" htmlFor="card">
              My card
            </label>
            <select id="card" name="card" defaultValue={f.card ?? ""} className="max-w-[16rem] rounded-lg border border-mist bg-white px-2 py-2">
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
            <label className="sr-only" htmlFor="kind">
              Card type
            </label>
            <select id="kind" name="kind" defaultValue={f.kind ?? ""} className="rounded-lg border border-mist bg-white px-2 py-2">
              <option value="">Credit and debit</option>
              <option value="credit">Credit cards</option>
              <option value="debit">Debit cards</option>
            </select>
            <label className="flex items-center gap-2 rounded-lg border border-mist bg-white px-3 py-2">
              <input type="checkbox" name="today" value="1" defaultChecked={f.today} className="accent-leaf" />
              Valid today
            </label>
            <button type="submit" className="rounded-lg px-3 py-2 underline underline-offset-4">
              Apply
            </button>
          </div>
        </form>
      </section>

      <nav aria-label="Categories" className="chips -mx-4 mb-2 flex gap-2 overflow-x-auto px-4 pb-3">
        <CategoryChip href={hrefWith(f, { category: "all" })} active={f.category === "all"} label="All" count={total} />
        {categories.map((c) => (
          <CategoryChip
            key={c}
            href={hrefWith(f, { category: c })}
            active={f.category === c}
            label={CATEGORY_LABELS[c]}
            count={counts.get(c) ?? 0}
          />
        ))}
      </nav>

      {groups.length > 0 ? (
        <>
          <p className="mb-2 text-sm text-ink-soft">
            {groups.length.toLocaleString("en-LK")} {groups.length === 1 ? "place" : "places"}, best deal first
            {f.today ? `, usable today` : ""}
          </p>
          <MerchantList groups={visible} bankNames={bankNames} today={today} />
          {groups.length > visible.length && (
            <Link
              href={`${hrefWith(f, {})}${hrefWith(f, {}).includes("?") ? "&" : "?"}show=${shown + PAGE}`}
              scroll={false}
              className="mt-6 block rounded-xl border-2 border-ink py-3 text-center font-bold no-underline hover:bg-ink hover:text-paper"
            >
              Show {Math.min(PAGE, groups.length - visible.length)} more places
            </Link>
          )}
        </>
      ) : (
        <div className="rounded-xl border-2 border-dashed border-mist px-5 py-8">
          <p className="font-bold">No live offers match{f.q ? ` “${f.q}”` : ""}.</p>
          <p className="mt-1 text-ink-soft">
            Try the shop&apos;s shorter name, or{" "}
            <Link className="underline" href={hrefWith({ q: f.q }, { category: "all" })}>
              search all categories and banks
            </Link>
            .
          </p>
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
      className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm whitespace-nowrap no-underline ${
        active ? "border-ink bg-ink text-paper" : "border-mist bg-white text-ink hover:border-ink"
      }`}
    >
      {label} <span className={active ? "text-paper/70" : "text-ink-soft"}>{count}</span>
    </Link>
  );
}
