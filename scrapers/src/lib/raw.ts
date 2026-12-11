import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** scrapers/ folder, independent of cwd. */
export const SCRAPERS_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

/** Keep each run's raw records in scrapers/.raw/<bank>/<date>.json (gitignored) for debugging. */
export async function saveRaw(bankId: string, date: string, raw: unknown[]): Promise<string> {
  const file = resolve(SCRAPERS_DIR, ".raw", bankId, `${date}.json`);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(raw, null, 2));
  return file;
}

export function fixturePath(bankId: string): string {
  return resolve(SCRAPERS_DIR, "fixtures", bankId, "raw.json");
}

/** Saved raw records (exactly what `fetchRaw` returned), used by tests and `--from-fixtures`. */
export async function loadFixture(bankId: string): Promise<unknown[]> {
  return JSON.parse(await readFile(fixturePath(bankId), "utf8")) as unknown[];
}

export async function saveFixture(bankId: string, raw: unknown[]): Promise<string> {
  const file = fixturePath(bankId);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(raw, null, 2) + "\n");
  return file;
}
