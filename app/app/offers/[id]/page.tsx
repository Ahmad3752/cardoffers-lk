import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronDownIcon, ChevronLeftIcon, ClockIcon, ExternalIcon, InfoIcon } from "@/components/icons";
import { CATEGORY_LABELS, formatCards, formatDate, formatDays, formatExpiry, formatLkr, headline } from "@/lib/deals";
import { getBank, getLiveOffer, todayColombo } from "@/lib/queries";
import type { Category } from "@cardoffers/shared";

export const dynamic = "force-dynamic";

type Params = Promise<{ id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const offer = await getLiveOffer((await params).id);
  return { title: offer ? `${offer.merchantName}: ${offer.title}` : "Offer not found" };
}

export default async function OfferPage({ params }: { params: Params }) {
  const offer = await getLiveOffer((await params).id);
  // Unknown, removed and expired offers all 404: expired offers are never shown.
  if (!offer) notFound();
  const bank = await getBank(offer.bankId);
  const { date: today } = todayColombo();
  const { figure, unit } = headline(offer);
  const expiry = formatExpiry(offer.validUntil, today);

  const facts: [string, string | undefined][] = [
    ["Cards", offer.eligibilityText ?? formatCards(offer)],
    ["Maximum discount", offer.capLkr ? formatLkr(offer.capLkr) : undefined],
    ["Minimum bill", offer.minSpendLkr ? formatLkr(offer.minSpendLkr) : undefined],
    ["Days", formatDays(offer.days) ?? "Every day"],
    ["Starts", offer.validFrom ? formatDate(offer.validFrom, true) : undefined],
    ["Ends", offer.validUntil ? formatDate(offer.validUntil, true) : "No end date stated"],
    ["Where", offer.location ?? offer.city ?? undefined],
  ];

  return (
    <main className="pt-4">
      <Link
        href="/"
        className="-ml-2 inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm font-bold text-ink no-underline transition-colors duration-150 hover:bg-mist/60"
      >
        <ChevronLeftIcon className="h-4 w-4" />
        All offers
      </Link>

      <article className="mt-3 rounded-2xl border border-mist bg-card p-5 sm:p-7">
        <p className="text-sm text-ink-soft">
          <Link href={`/banks/${offer.bankId}`} className="font-bold text-ink underline decoration-line underline-offset-4 hover:decoration-ink">
            {bank?.name ?? offer.bankId}
          </Link>
          {", "}
          {CATEGORY_LABELS[offer.category as Category] ?? offer.category}
        </p>
        <div className="mt-4 flex flex-wrap items-end gap-x-6 gap-y-3">
          <div>
            <div className="figure text-[4.5rem] sm:text-[5.5rem]">{figure}</div>
            {unit && <div className="mt-1 text-sm text-ink-soft">{unit}</div>}
          </div>
          <div className="min-w-0 flex-1 pb-1">
            <h1 className="text-2xl leading-tight font-bold text-balance sm:text-[1.75rem]">{offer.merchantName}</h1>
            <p
              className={`mt-2 inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-sm ${
                expiry.soon ? "bg-soon-wash font-bold text-soon" : "bg-paper text-ink-soft"
              }`}
            >
              <ClockIcon className="h-3.5 w-3.5" />
              {expiry.text}
            </p>
          </div>
        </div>

        <p className="mt-6 text-lg leading-snug">{offer.title}</p>
        {offer.description && offer.description !== offer.title && (
          <p className="mt-3 max-w-prose whitespace-pre-line text-[0.975rem]">{offer.description}</p>
        )}

        <dl className="mt-6 divide-y divide-mist rounded-xl border border-mist">
          {facts
            .filter((f): f is [string, string] => !!f[1])
            .map(([k, v]) => (
              <div key={k} className="grid grid-cols-1 gap-0.5 px-4 py-3 sm:grid-cols-[10rem_1fr] sm:gap-4">
                <dt className="text-sm text-ink-soft sm:text-base">{k}</dt>
                <dd className="whitespace-pre-line">{v}</dd>
              </div>
            ))}
        </dl>

        {offer.via && (
          <p className="mt-5 flex gap-2.5 rounded-xl bg-soon-wash p-4 text-sm text-soon" role="note">
            <InfoIcon className="mt-0.5 h-4 w-4" />
            <span>
              We could not read this bank&apos;s site directly, so this offer was read from {offer.via} and may be out of
              date. Check the bank&apos;s page before you rely on it.
            </span>
          </p>
        )}

        {offer.terms && (
          <details className="group mt-6">
            <summary className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 -ml-2 font-bold transition-colors duration-150 hover:bg-paper">
              <ChevronDownIcon className="h-4 w-4 transition-transform duration-200 group-open:rotate-180" />
              Terms and conditions
            </summary>
            <p className="mt-2 max-w-prose text-[0.95rem] whitespace-pre-line text-ink-soft">{offer.terms}</p>
          </details>
        )}
      </article>

      {/* Stays in reach on phones: the one thing to do next is check the bank's page. */}
      <div className="sticky bottom-0 z-30 -mx-4 mt-6 border-t border-mist bg-paper/95 px-4 py-3 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
        <a
          href={offer.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-ink px-5 font-bold text-paper no-underline transition-colors duration-150 hover:bg-ink/90 sm:inline-flex sm:w-auto"
        >
          View at {bank?.shortName ?? "the bank"}
          <ExternalIcon className="h-4 w-4" />
          <span className="sr-only">(opens in a new tab)</span>
        </a>
        <p className="mt-2 hidden text-sm text-ink-soft sm:block">Check the bank&apos;s page before you pay; it is the final word.</p>
      </div>

      <p className="mt-8 text-sm">
        <Link className="underline underline-offset-4" href={`/banks/${offer.bankId}`}>
          More {bank?.shortName ?? ""} offers
        </Link>
      </p>
    </main>
  );
}
