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

const MENTION = new RegExp(String.raw`\b(\d{1,2})${ORD}\s*(?:of\s+)?${MONTH_WORD}(?:,?\s*(\d{4}))?`, "gi");

/** "11 to 20 December 2026": the first day shares the month (and year) of the second. */
const SAME_MONTH_RANGE = new RegExp(
  String.raw`\b(\d{1,2})${ORD}\s*(?:to|-|–|until|till)\s*(\d{1,2})${ORD}\s+(?:of\s+)?${MONTH_WORD}(,?\s*\d{4})?`,
  "gi",
);

interface Mention {
  d: number;
  m: number;
  y?: number;
}

/** First YYYY-MM-DD for day/month that is on or after `floor` (an ISO date). */
function nextOccurrence(d: number, m: number, floor: string): string | undefined {
  const fy = +floor.slice(0, 4);
  for (const y of [fy, fy + 1]) {
    const iso = ymd(y, m, d);
    if (iso && iso >= floor) return iso;
  }
  return undefined;
}

/**
 * Read a validity phrase banks write in free text and return its dates:
 * - "Valid till 20th December 2026"            -> until only
 * - "25th December 2025 to 24th December 2026" -> from + until
 * - "Valid from 1 December 2026"               -> from only
 * - "5 January to 31 December 2026"            -> the start year is taken from the end date
 * - "21 Aug to 20 Jan" (no years at all)       -> the end is the next such date on or after `today`
 *   (the offer is still on the bank's page, so it has not ended yet), the start the one before it
 * Day-first dates only. `today` is an ISO date (Sri Lanka time).
 */
/** "till December 2026" with no day: the offer runs to the end of that month. */
const TILL_MONTH = new RegExp(String.raw`\b(?:till|until|up\s*to|ends?)\s+(?:the\s+)?(?:end\s+of\s+)?${MONTH_WORD}\s*(\d{4})\b`, "i");

function endOfMonth(y: number, m: number): string {
  return ymd(y, m, new Date(Date.UTC(y, m, 0)).getUTCDate())!;
}

export function parseValidity(
  text: string | null | undefined,
  today: string,
): { validFrom?: string; validUntil?: string } {
  if (!text) return {};
  const spelled = text.replace(SAME_MONTH_RANGE, (_all, d1, d2, mo, year) => `${d1} ${mo}${year ?? ""} to ${d2} ${mo}${year ?? ""}`);
  const found: Mention[] = [];
  for (const m of spelled.matchAll(MENTION)) {
    const mo = month(m[2]!);
    if (mo) found.push({ d: +m[1]!, m: mo, y: m[3] ? +m[3] : undefined });
  }
  if (found.length === 0) {
    const tm = TILL_MONTH.exec(spelled);
    const mo = tm ? month(tm[1]!) : undefined;
    return tm && mo ? { validUntil: endOfMonth(+tm[2]!, mo) } : {};
  }

  if (found.length === 1) {
    const one = found[0]!;
    const iso = one.y ? ymd(one.y, one.m, one.d) : nextOccurrence(one.d, one.m, today);
    if (!iso) return {};
    // "from" counts only right before a date: "surprises from Junior Warehouse" is not a start.
    const startsOnly = /\b(?:from|starting|starts?|commencing)(?:\s+(?:on|the))*\s+\d{1,2}(?:st|nd|rd|th)?\b/i.test(spelled) && !/\b(till|until|upto|up to|ends?|expires?)\b/i.test(spelled);
    return startsOnly ? { validFrom: iso } : { validUntil: iso };
  }

  const first = found[0]!;
  const last = found[found.length - 1]!;
  let until: string | undefined;
  let from: string | undefined;
  if (last.y) until = ymd(last.y, last.m, last.d);
  else if (first.y) {
    const f = ymd(first.y, first.m, first.d);
    until = f ? nextOccurrence(last.d, last.m, f) : undefined;
  } else until = nextOccurrence(last.d, last.m, today);
  if (first.y) from = ymd(first.y, first.m, first.d);
  else if (until) {
    const uy = +until.slice(0, 4);
    from = ymd(uy, first.m, first.d);
    if (from && from > until) from = ymd(uy - 1, first.m, first.d);
  }
  return { validFrom: from, validUntil: until };
}
