import Link from "next/link";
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
  ].filter(Boolean);

  return (
    <div className="grid grid-cols-[5.5rem_1fr] gap-x-4">
      <div className="pt-1 text-right">
        {isUpTo(deal.title) && deal.offerType !== "installment" && (
          <div className="mb-0.5 text-xs leading-tight text-ink-soft">up to</div>
        )}
        <div className={`figure ${size === "large" ? "text-[3.25rem]" : "text-[2.25rem]"}`}>{figure}</div>
        {unit && <div className="mt-1 text-xs leading-tight text-ink-soft">{unit}</div>}
      </div>
      <div className="min-w-0">
        <p className="font-bold">
          {bankName} <span className="font-normal text-ink-soft">{formatCards(deal)}</span>
        </p>
        <p className="mt-0.5 line-clamp-2 text-[0.95rem]">{deal.title}</p>
        {conditions.length > 0 && <p className="mt-1 text-sm text-ink-soft">{conditions.join(", ")}</p>}
        <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          <span className={expiry.soon ? "font-bold text-thambili-deep" : "text-ink-soft"}>{expiry.text}</span>
          <Link href={`/offers/${deal.id}`} className="underline decoration-mist underline-offset-4 hover:decoration-ink">
            Details
          </Link>
          <a
            href={deal.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-mist underline-offset-4 hover:decoration-ink"
          >
            View at bank
          </a>
        </p>
      </div>
    </div>
  );
}
