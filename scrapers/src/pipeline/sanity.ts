export interface SanityInput {
  /** Offers the adapter produced. */
  found: number;
  /** Offers zod rejected. */
  rejected: number;
  /** offersFound of this bank's last good run, if any. */
  lastGoodCount?: number;
}

export type SanityResult = { ok: true } | { ok: false; reason: string };

/**
 * The per-bank gate from CLAUDE.md. A run fails if zod rejects >20% of offers, it returns 0 offers,
 * or the count drops >60% vs. the last good run. (Throwing after 3 retries is handled by the caller.)
 */
export function checkSanity({ found, rejected, lastGoodCount }: SanityInput): SanityResult {
  if (found === 0) return { ok: false, reason: "0 offers returned" };
  const rejectedShare = rejected / found;
  if (rejectedShare > 0.2) {
    return { ok: false, reason: `validation rejected ${rejected}/${found} offers (${Math.round(rejectedShare * 100)}%)` };
  }
  const valid = found - rejected;
  if (lastGoodCount && valid < lastGoodCount * 0.4) {
    return { ok: false, reason: `offer count dropped from ${lastGoodCount} to ${valid} (>60%)` };
  }
  return { ok: true };
}
