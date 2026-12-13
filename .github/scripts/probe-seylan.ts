// Temporary: run Seylan's fetch on a GitHub runner with a small sample (no database).
import { seylan } from "../../scrapers/src/adapters/seylan";
import { PoliteHttp } from "../../scrapers/src/lib/http";

const started = Date.now();
const raw = (await seylan.fetchRaw({ http: new PoliteHttp(), log: (m) => console.log(`[seylan] ${m}`), sample: 40 })) as {
  name: string;
  detail: unknown;
}[];
console.log(`RESULT ${raw.length} offers, ${raw.filter((r) => r.detail).length} with detail, ${Math.round((Date.now() - started) / 1000)}s`);
for (const r of raw.slice(0, 3)) console.log(`  - ${r.name}`);
