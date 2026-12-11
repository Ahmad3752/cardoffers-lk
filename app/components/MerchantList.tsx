import type { MerchantGroup } from "@/lib/deals";
import { DealLine } from "./DealLine";

/** One row per merchant, best deal first; the rest fold away under "N more deals". */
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
    <ol className="divide-y divide-mist border-y border-mist">
      {groups.map((g) => (
        <li key={g.key} className="py-5">
          <div className="mb-3 flex items-center gap-3">
            {g.best.imageUrl && (
              // Bank-hosted merchant logo; plain img so we never proxy or store it.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={g.best.imageUrl}
                alt=""
                width={36}
                height={36}
                loading="lazy"
                className="h-9 w-9 shrink-0 rounded-md border border-mist bg-white object-contain"
              />
            )}
            <h2 className="text-lg leading-tight font-bold">{g.name}</h2>
          </div>
          <DealLine deal={g.best} bankName={bankNames.get(g.best.bankId) ?? g.best.bankId} today={today} />
          {g.others.length > 0 && (
            <details className="group mt-4">
              <summary className="ml-[6.5rem] inline-block rounded-full border border-mist px-3 py-1 text-sm hover:border-ink">
                <span className="group-open:hidden">
                  {g.others.length} more {g.others.length === 1 ? "deal" : "deals"}
                </span>
                <span className="hidden group-open:inline">Hide other deals</span>
              </summary>
              <ul className="mt-4 space-y-5">
                {g.others.map((d) => (
                  <li key={d.id}>
                    <DealLine deal={d} bankName={bankNames.get(d.bankId) ?? d.bankId} today={today} size="small" />
                  </li>
                ))}
              </ul>
            </details>
          )}
        </li>
      ))}
    </ol>
  );
}
