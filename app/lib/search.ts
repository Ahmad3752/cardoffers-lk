import { type Category, CATEGORIES } from "@cardoffers/shared";
import type { SortKey } from "./deals";
import type { Filters } from "./queries";

const isCategory = (v: string | undefined): v is Category => !!v && (CATEGORIES as readonly string[]).includes(v);

export type Search = Record<string, string | string[] | undefined>;

/** What the home page shows: the database filters plus the list order. */
export interface HomeQuery extends Filters {
  sort: SortKey;
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() || undefined;

/**
 * Reads the home page's URL. The Card dropdown carries both a card type and a single card:
 * `card=credit` / `card=debit` mean "any credit / debit card", anything else is a card id.
 * `kind=` is still read so older links keep working.
 */
export function readQuery(sp: Search): HomeQuery {
  const q = one(sp.q);
  const category = one(sp.category);
  const card = one(sp.card);
  const kind = card === "credit" || card === "debit" ? card : one(sp.kind);
  const sort = one(sp.sort);
  return {
    q,
    bank: one(sp.bank),
    card: card === "credit" || card === "debit" ? undefined : card,
    // Searching looks everywhere; browsing starts at dining.
    category: isCategory(category) ? category : category === "all" || q ? "all" : "dining",
    kind: kind === "credit" || kind === "debit" ? kind : undefined,
    sort: sort === "ending" || sort === "name" ? sort : "best",
  };
}

/** The Card dropdown's current value. */
export function cardValue(f: Pick<HomeQuery, "card" | "kind">): string {
  return f.card ?? f.kind ?? "";
}

/** A home page link with some of the query changed; empty and default values are left out. */
export function hrefWith(f: Partial<HomeQuery>, change: Partial<HomeQuery>): string {
  const next = { ...f, ...change };
  const p = new URLSearchParams();
  if (next.q) p.set("q", next.q);
  if (next.category) p.set("category", next.category);
  if (next.bank) p.set("bank", next.bank);
  const card = next.card ?? next.kind;
  if (card) p.set("card", card);
  if (next.sort && next.sort !== "best") p.set("sort", next.sort);
  const s = p.toString();
  return s ? `/?${s}` : "/";
}
