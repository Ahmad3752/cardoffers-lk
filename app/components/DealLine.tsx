import Link from "next/link";
import { ClockIcon, ExternalIcon } from "@/components/icons";
import { type Deal, formatCards, formatDays, formatExpiry, formatLkr, headline, isUpTo } from "@/lib/deals";

/** One bank's deal at a merchant: figure on the left, the conditions you need at the till on the right. */
export function DealLine({
  deal,
  bankName,
  today,
  size = "large",
}: {
  deal: Deal;
  bankName: string;
  today: string;
  size?: "large" | "small";
}) {
  const { figure, unit } = headline(deal);
  const expiry = formatExpiry(deal.validUntil, today);
  const days = formatDays(deal.days);
  const conditions = [
    deal.capLkr ? `Max ${formatLkr(deal.capLkr)} off` : undefined,
    deal.minSpendLkr ? `Min bill ${formatLkr(deal.minSpendLkr)}` : undefined,
    days,
  ].filter((c): c is string => !!c);

  return (
    <div className="grid grid-cols-[4.75rem_1fr] gap-x-4 sm:grid-cols-[5.5rem_1fr]">
      <div className="pt-1 text-right">
        {isUpTo(deal.title) && deal.offerType !== "installment" && (
          <div className="mb-0.5 text-xs leading-tight text-ink-soft">up to</div>
        )}
        <div className={`figure ${size === "large" ? "text-[2.75rem] sm:text-[3.25rem]" : "text-[2rem] sm:text-[2.25rem]"}`}>
          {figure}
        </div>
        {unit && <div className="mt-1 text-xs leading-tight text-ink-soft">{unit}</div>}
      </div>

      <div className="min-w-0">
        <p className="leading-snug">
          <span className="font-bold">{bankName}</span>{" "}
          <span className="text-ink-soft">{formatCards(deal)}</span>
        </p>
        <p className="mt-1 line-clamp-2 text-[0.95rem] leading-snug">{deal.title}</p>

        {(conditions.length > 0 || expiry.text) && (
          <ul className="mt-2 flex flex-wrap gap-1.5 text-[0.8125rem]" aria-label="Conditions">
            <li
              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 ${
                expiry.soon ? "bg-soon-wash font-bold text-soon" : "bg-paper text-ink-soft"
              }`}
            >
              <ClockIcon className="h-3.5 w-3.5" />
              {expiry.text}
            </li>
            {conditions.map((c) => (
              <li key={c} className="rounded-md bg-paper px-2 py-0.5 text-ink-soft">
                {c}
              </li>
            ))}
          </ul>
        )}

        <div className="mt-3 flex flex-wrap gap-2">
          <Link
            href={`/offers/${deal.id}`}
            className="inline-flex min-h-10 items-center rounded-lg border border-line px-3.5 text-sm font-bold text-ink no-underline transition-colors duration-150 hover:border-ink hover:bg-paper"
          >
            Details
          </Link>
          <a
            href={deal.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3 text-sm text-ink underline decoration-line underline-offset-4 transition-colors duration-150 hover:decoration-ink"
          >
            View at {bankName}
            <ExternalIcon className="h-3.5 w-3.5" />
            <span className="sr-only">(opens the bank&apos;s site in a new tab)</span>
          </a>
        </div>
      </div>
    </div>
  );
}
