import { TIER_ORDER } from "@cardoffers/shared";

export interface PickerCard {
  id: string;
  bankId: string;
  name: string;
  kind: "credit" | "debit" | "prepaid";
  tier: string | null;
}

const KIND_ORDER = { debit: 0, credit: 1, prepaid: 2 } as const;

/** Picker order: debit cards first, then credit, then prepaid; lowest tier first inside each; then by name. */
export function sortCards<T extends Pick<PickerCard, "name" | "kind" | "tier">>(list: T[]): T[] {
  const tierRank = (tier: string | null) => {
    if (!tier) return -1; // untiered ("Debit Card", "Credit Card") before gold and up
    const i = (TIER_ORDER as string[]).indexOf(tier);
    return i < 0 ? TIER_ORDER.length : i;
  };
  return [...list].sort(
    (a, b) =>
      KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || tierRank(a.tier) - tierRank(b.tier) || a.name.localeCompare(b.name),
  );
}
