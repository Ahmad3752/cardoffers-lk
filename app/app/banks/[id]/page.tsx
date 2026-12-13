import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeftIcon, ExternalIcon } from "@/components/icons";
import { MerchantList } from "@/components/MerchantList";
import { groupByMerchant } from "@/lib/deals";
import { findOffers, getBank, lastSuccessfulRun, todayColombo } from "@/lib/queries";

export const dynamic = "force-dynamic";

type Params = Promise<{ id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const bank = await getBank((await params).id);
  return { title: bank ? `${bank.name} card offers` : "Bank not found" };
}

const CHECKED = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Colombo",
});

const PAGE = 40;

export default async function BankPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const showParam = (await searchParams).show;
  const shown = Math.min(Math.max(Number(Array.isArray(showParam) ? showParam[0] : showParam) || PAGE, PAGE), 2000);
  const bank = await getBank(id);
  if (!bank) notFound();
  const [rows, lastRun] = await Promise.all([findOffers({ bank: id, category: "all" }), lastSuccessfulRun(id)]);
  const { date: today } = todayColombo();
  const groups = groupByMerchant(rows);

  return (
    <main className="pt-4">
      <Link
        href="/"
        className="-ml-2 inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm font-bold text-ink no-underline transition-colors duration-150 hover:bg-mist/60"
      >
        <ChevronLeftIcon className="h-4 w-4" />
        All offers
      </Link>
      <h1 className="mt-3 text-[2rem] leading-tight font-bold text-balance sm:text-[2.5rem]">{bank.name} card offers</h1>
      <p className="mt-2 max-w-prose text-ink-soft">
        {rows.length.toLocaleString("en-LK")} live offers at {groups.length.toLocaleString("en-LK")} places.{" "}
        {lastRun
          ? `Last checked ${CHECKED.format(new Date(lastRun.replace(" ", "T") + "Z"))} (Sri Lanka time).`
          : "Not checked yet."}{" "}
        <a
          className="inline-flex items-center gap-1 text-accent underline-offset-4 hover:underline"
          href={bank.offersUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          {bank.shortName}&apos;s own offers page
          <ExternalIcon className="h-3.5 w-3.5" />
        </a>
      </p>
      <div className="mt-6">
        {groups.length > 0 ? (
          <>
            <MerchantList groups={groups.slice(0, shown)} bankNames={new Map([[bank.id, bank.shortName]])} today={today} />
            {groups.length > shown && (
              <Link
                href={`/banks/${bank.id}?show=${shown + PAGE}`}
                scroll={false}
                className="mt-6 flex min-h-12 items-center justify-center rounded-xl border border-line bg-card font-bold text-ink no-underline transition-colors duration-150 hover:border-ink-soft hover:bg-paper"
              >
                Show {Math.min(PAGE, groups.length - shown)} more places
              </Link>
            )}
          </>
        ) : (
          <p className="rounded-2xl border-2 border-dashed border-line bg-card px-5 py-10 text-center">
            No live offers from {bank.shortName} yet. We add banks one at a time; check back soon.
          </p>
        )}
      </div>
    </main>
  );
}
