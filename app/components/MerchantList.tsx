import type { Category } from "@cardoffers/shared";
import { ChevronDownIcon } from "@/components/icons";
import { CATEGORY_LABELS, type MerchantGroup } from "@/lib/deals";
import { DealLine } from "./DealLine";
import { MerchantLogo } from "./MerchantLogo";

/** One card per merchant, best deal first; the rest fold away under "N more deals". */
export function MerchantList({
  groups,
  bankNames,
  today,
}: {
  groups: MerchantGroup[];
  bankNames: Map<string, string>;
  today: string;
}) {
  return (
    <ol className="space-y-3">
      {groups.map((g) => {
        const banks = new Set([g.best, ...g.others].map((d) => d.bankId)).size;
        return (
          <li key={g.key} className="rounded-2xl border border-mist bg-card p-4 sm:p-5">
            <div className="mb-4 flex items-center gap-3">
              <MerchantLogo src={g.best.imageUrl} name={g.name} />
              <div className="min-w-0">
                <h2 className="text-lg leading-tight font-bold text-balance">{g.name}</h2>
                <p className="mt-0.5 text-sm text-ink-soft">
                  {CATEGORY_LABELS[g.best.category as Category] ?? g.best.category}
                  {banks > 1 ? `, ${banks} banks` : ""}
                </p>
              </div>
            </div>

            <DealLine deal={g.best} bankName={bankNames.get(g.best.bankId) ?? g.best.bankId} today={today} />

            {g.others.length > 0 && (
              <details className="group mt-4 border-t border-mist pt-3">
                <summary className="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2 text-sm font-bold text-ink transition-colors duration-150 hover:bg-paper">
                  <ChevronDownIcon className="h-4 w-4 transition-transform duration-200 group-open:rotate-180" />
                  <span className="group-open:hidden">
                    {g.others.length} more {g.others.length === 1 ? "deal" : "deals"} here
                  </span>
                  <span className="hidden group-open:inline">Hide other deals</span>
                </summary>
                <ul className="mt-4 space-y-6">
                  {g.others.map((d) => (
                    <li key={d.id}>
                      <DealLine deal={d} bankName={bankNames.get(d.bankId) ?? d.bankId} today={today} size="small" />
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </li>
        );
      })}
    </ol>
  );
}
