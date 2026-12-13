import { db, libsql } from "@cardoffers/db";
import { banks } from "@cardoffers/db/schema";
import { toIsoDateColombo } from "@cardoffers/shared";
import { inArray } from "drizzle-orm";
import { ADAPTERS } from "../adapters";
import type { BankAdapter } from "../adapters/types";
import { BlockedError, PoliteHttp } from "../lib/http";
import { loadFixture, saveRaw } from "../lib/raw";
import { finalizeOffers } from "./normalize";
import { checkSanity } from "./sanity";
import { lastGoodCount, recordRun, saveOffers, syncOfferCards } from "./save";
import { type BankSummary, type CliOptions, formatSummary, parseArgs } from "./cli";

export { formatSummary, parseArgs };

async function runBank(adapter: BankAdapter, opts: CliOptions, http: PoliteHttp): Promise<BankSummary> {
  const started = Date.now();
  const startedAt = new Date().toISOString();
  const now = new Date();
  const today = toIsoDateColombo(now);
  const bankId = adapter.bankId;
  const log = (msg: string) => console.log(`[${bankId}] ${msg}`);
  const base = { bank: bankId, found: 0, new: 0, updated: 0, removed: 0 };

  try {
    const raw = opts.fromFixtures ? await loadFixture(bankId) : await adapter.fetchRaw({ http, log });
    if (!opts.fromFixtures) log(`raw saved to ${await saveRaw(bankId, today, raw)}`);

    const drafts = adapter.toOffers(raw, now);
    const { offers, rejected } = finalizeOffers(drafts, today);
    for (const r of rejected.slice(0, 5)) log(`rejected ${r.id}: ${r.issues}`);

    const sanity = checkSanity({
      found: drafts.length,
      rejected: rejected.length,
      lastGoodCount: await lastGoodCount(db, bankId),
    });
    if (!sanity.ok) {
      await recordRun(db, { bankId, startedAt, status: "failed", offersFound: drafts.length, offersSaved: 0, error: sanity.reason });
      return { ...base, status: "failed", found: drafts.length, ms: Date.now() - started, error: sanity.reason };
    }

    const saved = await saveOffers(db, bankId, offers, today);
    await syncOfferCards(db, bankId);
    await recordRun(db, { bankId, startedAt, status: "ok", offersFound: offers.length, offersSaved: offers.length });
    return { ...base, status: "ok", found: offers.length, ...saved, ms: Date.now() - started };
  } catch (err) {
    const blocked = err instanceof BlockedError;
    const message = err instanceof Error ? err.message : String(err);
    // Last good offers stay in the DB untouched; only the failure is recorded.
    await recordRun(db, {
      bankId,
      startedAt,
      status: blocked ? "blocked" : "failed",
      offersFound: 0,
      offersSaved: 0,
      error: message,
    }).catch((e) => log(`could not record run: ${e}`));
    return { ...base, status: blocked ? "blocked" : "failed", ms: Date.now() - started, error: message };
  }
}

export async function main(argv: string[]): Promise<number> {
  const opts = parseArgs(argv);
  const adapters = (opts.only ? ADAPTERS.filter((a) => opts.only!.includes(a.bankId)) : ADAPTERS).filter(
    (a) => !opts.skip?.includes(a.bankId),
  );
  const unknown = [...(opts.only ?? []), ...(opts.skip ?? [])].filter((id) => !ADAPTERS.some((a) => a.bankId === id));
  if (unknown.length) console.warn(`no adapter for: ${unknown.join(", ")}`);
  if (opts.skip?.length) console.log(`skipping: ${opts.skip.join(", ")}`);
  if (adapters.length === 0) {
    console.log("nothing to scrape");
    return 1;
  }

  // Banks with an adapter are the ones the site shows.
  await db.update(banks).set({ enabled: true }).where(inArray(banks.id, ADAPTERS.map((a) => a.bankId)));

  const http = new PoliteHttp();
  // One bank failing never stops the others; different hosts run in parallel.
  const rows = await Promise.all(adapters.map((a) => runBank(a, opts, http)));
  console.log("\n" + formatSummary(rows));
  return rows.every((r) => r.status === "ok") ? 0 : 1;
}

const isCli = process.argv[1] && /run-all\.[jt]s$/.test(process.argv[1]);
if (isCli) {
  main(process.argv.slice(2))
    .then((code) => {
      libsql.close();
      process.exitCode = code;
    })
    .catch((err) => {
      console.error(err);
      libsql.close();
      process.exitCode = 1;
    });
}
