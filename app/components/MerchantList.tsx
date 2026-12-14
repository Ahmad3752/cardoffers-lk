import Link from "next/link";
import { ChevronDownIcon } from "@/components/icons";
import { type Deal, formatCards, formatDays, formatExpiry, formatLkr, type MerchantGroup, tagText } from "@/lib/deals";
import { MerchantLogo } from "./MerchantLogo";

/** One compact row per merchant, best deal first; deals from other banks fold away under "+N more". */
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
    <ol className="space-y-2">
      {groups.map((g) => (
        <li key={g.key} className="overflow-hidden rounded-xl border border-mist bg-card">
          <Link
            href={`/offers/${g.best.id}`}
            className="flex min-h-[4.25rem] items-center gap-3 px-3 py-2.5 text-ink no-underline transition-colors duration-150 hover:bg-paper/70 sm:gap-4 sm:px-4"
          >
            <MerchantLogo src={g.best.imageUrl} name={g.name} />
            <div className="min-w-0 flex-1">
              <h2 className="line-clamp-2 text-base leading-snug font-bold sm:line-clamp-1 sm:text-[1.0625rem]">{g.name}</h2>
              <DealMeta deal={g.best} bankName={bankNames.get(g.best.bankId) ?? g.best.bankId} today={today} />
            </div>
            <DealTag deal={g.best} />
          </Link>

          {g.others.length > 0 && (
            <details className="group border-t border-mist">
              <summary className="flex min-h-10 items-center gap-1.5 px-3 text-sm font-bold text-accent transition-colors duration-150 hover:bg-paper/70 sm:px-4">
                <ChevronDownIcon className="h-4 w-4 transition-transform duration-200 group-open:rotate-180" />
                <span className="group-open:hidden">
                  +{g.others.length} more {g.others.length === 1 ? "deal" : "deals"}
                  <span className="font-normal text-ink-soft"> from {otherBanks(g, bankNames)}</span>
                </span>
                <span className="hidden group-open:inline">Hide other deals</span>
              </summary>
              <ul className="border-t border-mist">
                {g.others.map((d) => (
                  <li key={d.id} className="border-b border-mist last:border-b-0">
                    <Link
                      href={`/offers/${d.id}`}
                      className="flex min-h-12 items-center gap-3 py-2 pr-3 pl-[3.75rem] text-ink no-underline transition-colors duration-150 hover:bg-paper/70 sm:pr-4 sm:pl-[4.75rem]"
                    >
                      <div className="min-w-0 flex-1">
                        <DealMeta deal={d} bankName={bankNames.get(d.bankId) ?? d.bankId} today={today} />
                      </div>
                      <DealTag deal={d} small />
                    </Link>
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

function otherBanks(g: MerchantGroup, bankNames: Map<string, string>): string {
  const names = [...new Set(g.others.map((d) => bankNames.get(d.bankId) ?? d.bankId))];
  return names.length <= 2 ? names.join(" and ") : `${names.slice(0, 2).join(", ")} and more`;
}

/** "People's · Credit cards · max Rs 20,000 off · until 31 Dec" on one wrapping line. */
function DealMeta({ deal, bankName, today }: { deal: Deal; bankName: string; today: string }) {
  const expiry = formatExpiry(deal.validUntil, today);
  const parts = [
    formatCards(deal),
    deal.capLkr ? `max ${formatLkr(deal.capLkr)} off` : undefined,
    deal.minSpendLkr ? `min bill ${formatLkr(deal.minSpendLkr)}` : undefined,
    formatDays(deal.days),
  ].filter((p): p is string => !!p);
  return (
    <p className="mt-0.5 text-sm leading-snug text-ink-soft">
      <span className="font-bold text-ink">{bankName}</span>
      {parts.map((p) => (
        <span key={p}> · {p}</span>
      ))}
      <span className={expiry.soon ? "font-bold text-soon" : undefined}> · {expiry.text}</span>
    </p>
  );
}

function DealTag({ deal, small = false }: { deal: Deal; small?: boolean }) {
  return (
    <span
      className={`shrink-0 rounded-lg bg-ok font-bold whitespace-nowrap text-white ${
        small ? "px-2 py-1 text-xs" : "px-2 py-1 text-xs sm:px-2.5 sm:py-1.5 sm:text-sm"
      }`}
    >
      {tagText(deal)}
    </span>
  );
}
