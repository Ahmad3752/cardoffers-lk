// Rebuild offer_cards for every bank (or the banks named) from the cards now in the DB.
// Run after editing data/cards.json + `npm run db:push`, so card filters see the new cards.
// Usage: npm run sync-cards -w @cardoffers/scrapers [-- bank1,bank2]
import { db, libsql } from "@cardoffers/db";
import { banks } from "@cardoffers/db/schema";
import { syncOfferCards } from "../pipeline/save";

const only = process.argv[2]?.split(",").map((s) => s.trim()).filter(Boolean);
const ids = only ?? (await db.select({ id: banks.id }).from(banks)).map((b) => b.id);
for (const id of ids) console.log(`${id}: ${await syncOfferCards(db, id)} links`);
libsql.close();
