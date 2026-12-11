import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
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

export default async function BankPage({ params }: { params: Params }) {
  const { id } = await params;
  const bank = await getBank(id);
  if (!bank) notFound();
  const [rows, lastRun] = await Promise.all([findOffers({ bank: id, category: "all" }), lastSuccessfulRun(id)]);
  const { date: today } = todayColombo();
  const groups = groupByMerchant(rows);

  return (
    <main className="pt-4">
      <Link href="/" className="text-sm underline underline-offset-4">
        All offers
      </Link>
      <h1 className="mt-4 text-[2rem] leading-tight font-bold">{bank.name}</h1>
      <p className="mt-2 text-ink-soft">
        {rows.length.toLocaleString("en-LK")} live offers at {groups.length.toLocaleString("en-LK")} places.{" "}
        {lastRun
          ? `Last checked ${CHECKED.format(new Date(lastRun.replace(" ", "T") + "Z"))} (Sri Lanka time).`
          : "Not checked yet."}{" "}
        <a className="underline" href={bank.offersUrl} target="_blank" rel="noopener noreferrer">
          {bank.shortName}&apos;s offers page
        </a>
      </p>
      <div className="mt-6">
        {groups.length > 0 ? (
          <MerchantList groups={groups} bankNames={new Map([[bank.id, bank.shortName]])} today={today} />
        ) : (
          <p className="rounded-xl border-2 border-dashed border-mist px-5 py-8">
            No live offers from {bank.shortName} yet. We add banks one at a time; check back soon.
          </p>
        )}
      </div>
    </main>
  );
}
