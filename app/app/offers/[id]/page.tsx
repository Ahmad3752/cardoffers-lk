import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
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
    ["Bank", bank?.name ?? offer.bankId],
    ["Cards", offer.eligibilityText ?? formatCards(offer)],
    ["Maximum discount", offer.capLkr ? formatLkr(offer.capLkr) : undefined],
    ["Minimum bill", offer.minSpendLkr ? formatLkr(offer.minSpendLkr) : undefined],
    ["Days", formatDays(offer.days) ?? "Every day"],
    ["Starts", offer.validFrom ? formatDate(offer.validFrom, true) : undefined],
    ["Ends", offer.validUntil ? formatDate(offer.validUntil, true) : "No end date stated"],
    ["Where", offer.location ?? offer.city ?? undefined],
    ["Category", CATEGORY_LABELS[offer.category as Category] ?? offer.category],
  ];

  return (
    <main className="pt-4">
      <Link href="/" className="text-sm underline underline-offset-4">
        All offers
      </Link>
      <div className="mt-6 grid grid-cols-[auto_1fr] items-end gap-x-5">
        <div>
          <div className="figure text-[5rem]">{figure}</div>
          {unit && <div className="mt-1 text-sm text-ink-soft">{unit}</div>}
        </div>
        <div className="min-w-0 pb-1">
          <h1 className="text-2xl leading-tight font-bold text-balance">{offer.merchantName}</h1>
          <p className={`mt-1 text-sm ${expiry.soon ? "font-bold text-thambili-deep" : "text-ink-soft"}`}>{expiry.text}</p>
        </div>
      </div>

      <p className="mt-6 text-lg">{offer.title}</p>
      {offer.description && offer.description !== offer.title && (
        <p className="mt-3 max-w-prose whitespace-pre-line">{offer.description}</p>
      )}

      <dl className="mt-8 divide-y divide-mist border-y border-mist">
        {facts
          .filter((f): f is [string, string] => !!f[1])
          .map(([k, v]) => (
            <div key={k} className="grid grid-cols-[8rem_1fr] gap-4 py-3">
              <dt className="text-ink-soft">{k}</dt>
              <dd className="whitespace-pre-line">{v}</dd>
            </div>
          ))}
      </dl>

      <a
        href={offer.sourceUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-8 inline-block rounded-xl bg-ink px-5 py-3 font-bold text-paper no-underline hover:bg-ink/90"
      >
        View at {bank?.shortName ?? "the bank"}
      </a>
      <p className="mt-2 text-sm text-ink-soft">Check the bank&apos;s page before you pay; it is the final word.</p>
      {offer.via && (
        <p className="mt-1 text-sm text-ink-soft">
          We could not read this bank&apos;s site directly, so this offer was read from {offer.via} and may be out of date.
        </p>
      )}

      {offer.terms && (
        <section className="mt-10">
          <h2 className="text-lg font-bold">Terms</h2>
          <p className="mt-2 max-w-prose text-[0.95rem] whitespace-pre-line text-ink-soft">{offer.terms}</p>
        </section>
      )}

      <p className="mt-10 text-sm text-ink-soft">
        <Link className="underline" href={`/banks/${offer.bankId}`}>
          More {bank?.shortName ?? ""} offers
        </Link>
      </p>
    </main>
  );
}
