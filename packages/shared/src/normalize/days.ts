import { DAYS, type Day } from "../schemas";

const DAY_WORD = String.raw`(mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:r(?:s(?:day)?)?)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)s?\.?`;
const DAY_RE = new RegExp(String.raw`\b${DAY_WORD}(?![a-z])`, "gi");
const RANGE_RE = new RegExp(
  String.raw`\b${DAY_WORD}\s*(?:to|-|–|—|through|thru|till|until)\s*${DAY_WORD}(?![a-z])`,
  "gi",
);

function toDay(word: string): Day {
  return word.slice(0, 3).toLowerCase() as Day;
}

/** Days from `from` to `to` inclusive, wrapping around the week ("Fri to Mon"). */
function dayRange(from: Day, to: Day): Day[] {
  const out: Day[] = [];
  let i = DAYS.indexOf(from);
  const end = DAYS.indexOf(to);
  for (let guard = 0; guard < 7; guard++) {
    out.push(DAYS[i]!);
    if (i === end) break;
    i = (i + 1) % 7;
  }
  return out;
}

/**
 * Which days an offer is valid on: "every Friday" -> ["fri"], "weekends" -> ["sat","sun"],
 * "Mon to Thu" -> ["mon","tue","wed","thu"]. No day mentioned, or all seven -> "all".
 */
export function parseDays(text: string | null | undefined): Day[] | "all" {
  if (!text) return "all";
  const t = text.toLowerCase();
  if (/\b(every\s?day|daily|all\s+days|7\s+days\s+a\s+week|seven\s+days)\b/.test(t)) return "all";

  const days = new Set<Day>();
  let rest = t;
  for (const m of t.matchAll(RANGE_RE)) {
    for (const d of dayRange(toDay(m[1]!), toDay(m[2]!))) days.add(d);
    rest = rest.replace(m[0], " ");
  }
  if (/\bweekends?\b/.test(rest)) ["sat", "sun"].forEach((d) => days.add(d as Day));
  if (/\bweekdays?\b/.test(rest)) ["mon", "tue", "wed", "thu", "fri"].forEach((d) => days.add(d as Day));
  for (const m of rest.matchAll(DAY_RE)) days.add(toDay(m[1]!));

  if (days.size === 0 || days.size === 7) return "all";
  return DAYS.filter((d) => days.has(d));
}
