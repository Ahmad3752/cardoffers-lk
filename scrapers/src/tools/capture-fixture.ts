// Save a small real sample of a bank's raw records as its test fixture.
// Usage: npm run fixture -w @cardoffers/scrapers -- hnb [perCategory=3]
import { ADAPTERS } from "../adapters";
import { PoliteHttp } from "../lib/http";
import { saveFixture } from "../lib/raw";

const [bankId, sampleArg] = process.argv.slice(2);
const adapter = ADAPTERS.find((a) => a.bankId === bankId);
if (!adapter) {
  console.error(`usage: capture-fixture <bank> [sample]; banks: ${ADAPTERS.map((a) => a.bankId).join(", ")}`);
  process.exit(1);
}
const raw = await adapter.fetchRaw({
  http: new PoliteHttp(),
  log: (m) => console.log(`[${bankId}] ${m}`),
  sample: Number(sampleArg ?? 3),
});
console.log(`saved ${raw.length} records to ${await saveFixture(adapter.bankId, raw)}`);
