/** Pure CLI helpers for run-all (no DB access, so tests can import them). */

export interface CliOptions {
  only?: string[];
  /** Banks to leave out, e.g. the ones whose firewall blocks the machine we run on. */
  skip?: string[];
  fromFixtures: boolean;
}

export function parseArgs(argv: string[]): CliOptions {
  const opts: CliOptions = { fromFixtures: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    if (arg === "--from-fixtures") opts.fromFixtures = true;
    else if (arg === "--only" || arg.startsWith("--only=")) {
      const value = arg.includes("=") ? arg.slice("--only=".length) : argv[++i];
      if (!value) throw new Error("--only needs a bank id, e.g. --only hnb,sampath");
      opts.only = [...(opts.only ?? []), ...value.split(",").map((s) => s.trim()).filter(Boolean)];
    } else if (arg === "--skip" || arg.startsWith("--skip=")) {
      const value = arg.includes("=") ? arg.slice("--skip=".length) : argv[++i];
      if (!value) throw new Error("--skip needs a bank id, e.g. --skip boc,ntb");
      opts.skip = [...(opts.skip ?? []), ...value.split(",").map((s) => s.trim()).filter(Boolean)];
    } else throw new Error(`unknown argument: ${arg}`);
  }
  return opts;
}

export interface BankSummary {
  bank: string;
  status: "ok" | "failed" | "blocked";
  found: number;
  new: number;
  updated: number;
  removed: number;
  ms: number;
  error?: string;
}

export function formatSummary(rows: BankSummary[]): string {
  const header = ["bank", "status", "found", "new", "updated", "removed", "ms"];
  const lines = rows.map((r) => [r.bank, r.status, r.found, r.new, r.updated, r.removed, r.ms].map(String));
  const widths = header.map((h, i) => Math.max(h.length, ...lines.map((l) => l[i]!.length)));
  const fmt = (cells: string[]) => cells.map((c, i) => c.padEnd(widths[i]!)).join(" | ");
  const out = [fmt(header), widths.map((w) => "-".repeat(w)).join("-|-"), ...lines.map(fmt)];
  for (const r of rows) if (r.error) out.push(`${r.bank}: ${r.error}`);
  return out.join("\n");
}
