/** Currency prefix as written by Sri Lankan banks: "Rs.", "Rs", "LKR", "Rs/-". */
const CUR = String.raw`(?:rs\.?\/?-?|lkr|rupees)\s*`;
/** An amount with optional thousands separators and decimals: "5,000", "2500.00". Not "Rs. 1 mn": that is a million. */
const AMT = String.raw`(\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?(?!\d|\s*(?:mn|mio|million|billion|bn)\b)`;

/** "5,000" -> 5000. Rounds to whole rupees. */
export function parseLkrAmount(raw: string): number | undefined {
  const n = Number(raw.replace(/,/g, ""));
  return Number.isFinite(n) ? Math.round(n) : undefined;
}

/**
 * The headline percentage: "20% off" -> 20, "upto 50 percent" -> 50, "12.5%" -> 12.5.
 * Returns the first percentage found; ignores 0% (installment plans).
 */
export function parsePercent(text: string | null | undefined): number | undefined {
  if (!text) return undefined;
  const re = /(\d{1,3}(?:\.\d+)?)\s*(?:%|per\s?cent\b)/gi;
  for (const m of text.matchAll(re)) {
    const n = Number(m[1]);
    if (n > 0 && n <= 100) return n;
  }
  return undefined;
}

const CAP_RES = [
  // "max discount Rs. 5,000", "maximum savings of LKR 10,000", "capped at Rs 7,500", "up to Rs. 3,000", "limited to LKR 2,000"
  new RegExp(
    String.raw`(?:max(?:imum)?\.?|capped(?:\s+at)?|cap(?:\s+of)?|up\s?to|upto|limited\s+to|not\s+exceeding)[^\d%\n]{0,40}?${CUR}${AMT}`,
    "i",
  ),
  // "Rs. 5,000 maximum", "LKR 5000 max"
  new RegExp(String.raw`${CUR}${AMT}\s*(?:\(?\s*max(?:imum)?\b)`, "i"),
];

/** Maximum discount in LKR: "max Rs. 5,000" -> 5000. */
export function parseCapLkr(text: string | null | undefined): number | undefined {
  if (!text) return undefined;
  for (const re of CAP_RES) {
    const m = re.exec(text);
    if (m?.[1]) return parseLkrAmount(m[1]);
  }
  return undefined;
}

const MIN_RES = [
  // "minimum spend of LKR 10,000", "min. bill value Rs 3,000", "bills above Rs 2,500", "transactions over LKR 5000"
  new RegExp(
    String.raw`(?:min(?:imum)?\.?(?![a-z])[^\d%\n]{0,40}?|(?:above|over|exceeding|more\s+than|in\s+excess\s+of)\s*)${CUR}${AMT}`,
    "i",
  ),
  // "Rs. 2,500 and above", "LKR 5,000 or more"
  new RegExp(String.raw`${CUR}${AMT}\s*(?:and|&|or)\s*(?:above|more|over)`, "i"),
];

/** Minimum spend in LKR: "bills above Rs 2,500" -> 2500. */
export function parseMinSpend(text: string | null | undefined): number | undefined {
  if (!text) return undefined;
  for (const re of MIN_RES) {
    const m = re.exec(text);
    if (m?.[1]) return parseLkrAmount(m[1]);
  }
  return undefined;
}
