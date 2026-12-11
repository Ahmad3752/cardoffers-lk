const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
};

const COLOMBO = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Colombo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** A Date as YYYY-MM-DD in Sri Lanka time (UTC+05:30). */
export function toIsoDateColombo(date: Date): string {
  return COLOMBO.format(date);
}

/** Build YYYY-MM-DD if it is a real calendar date. */
function ymd(y: number, m: number, d: number): string | undefined {
  if (y < 2000 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return undefined;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCMonth() !== m - 1) return undefined; // e.g. 31 Feb
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

function month(word: string): number | undefined {
  return MONTHS[word.slice(0, word.toLowerCase().startsWith("sept") ? 4 : 3).toLowerCase()];
}

const MONTH_WORD = String.raw`(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?`;
const ORD = String.raw`(?:st|nd|rd|th)?`;
const DMY_TEXT = new RegExp(String.raw`\b(\d{1,2})${ORD}\s*(?:of\s+)?${MONTH_WORD},?\s*(\d{4})\b`, "i");
const MDY_TEXT = new RegExp(String.raw`\b${MONTH_WORD}\s+(\d{1,2})${ORD},?\s*(\d{4})\b`, "i");

/**
 * Parse the date formats banks use into YYYY-MM-DD:
 * - epoch milliseconds (number or string, e.g. "1797445740000"), read in Sri Lanka time
 * - ISO "2026-12-31" or "2026-12-31T10:00:00Z" (date part kept as written)
 * - "31st December 2026", "31 Dec 2026", "December 31, 2026"
 * - day-first numeric "31/12/2026", "31.12.2026", "31-12-2026"
 */
export function parseDate(input: string | number | null | undefined): string | undefined {
  if (input === null || input === undefined || input === "") return undefined;

  if (typeof input === "number" || /^\s*\d{10,13}\s*$/.test(input)) {
    let n = Number(input);
    if (n < 1e12) n *= 1000; // epoch seconds
    const d = new Date(n);
    return Number.isNaN(d.getTime()) ? undefined : toIsoDateColombo(d);
  }

  const s = input.trim();
  let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (m) return ymd(+m[1]!, +m[2]!, +m[3]!);

  m = /\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})\b/.exec(s);
  if (m) return ymd(+m[3]!, +m[2]!, +m[1]!);

  m = DMY_TEXT.exec(s);
  if (m) {
    const mo = month(m[2]!);
    return mo ? ymd(+m[3]!, mo, +m[1]!) : undefined;
  }

  m = MDY_TEXT.exec(s);
  if (m) {
    const mo = month(m[1]!);
    return mo ? ymd(+m[3]!, mo, +m[2]!) : undefined;
  }

  return undefined;
}
