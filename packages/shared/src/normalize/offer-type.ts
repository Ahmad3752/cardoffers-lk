import type { OfferType } from "../schemas";
import { parseLkrAmount, parsePercent } from "./money";

export interface ParsedOfferType {
  offerType: OfferType;
  /** 20 for 20%, 5000 for Rs 5,000 off, 12 for 12 months. */
  value?: number;
}

/** Classify an offer headline/description: percent, fixed amount, BOGO, installment, cashback. */
export function parseOfferType(text: string | null | undefined): ParsedOfferType {
  if (!text) return { offerType: "other" };
  const t = text.toLowerCase();

  // A real discount beats an installment plan mentioned in the same headline:
  // "Up to 50% off ... + Up to 12 Months 0% Installments" is a 50% offer.
  const discount = /(\d{1,3}(?:\.\d+)?)\s*%\s*(?:off|discount|savings?)\b/.exec(t);
  if (discount?.[1] && Number(discount[1]) > 0 && !/\bcash\s?back\b/.test(t)) {
    return { offerType: "percent", value: Number(discount[1]) };
  }

  const months = /\b(\d{1,2})\s*(?:-\s*)?months?\b[^.\n]{0,40}?\b(installment|instalment|easy payment|epp|0% interest|settlement plan)/.exec(t)
    ?? /\b(?:0%|zero\s*%?|interest[- ]free)[^.\n]{0,40}?\b(\d{1,2})\s*months?\b/.exec(t);
  // Sampath calls it a "0% Interest Extended Settlement Plan".
  if (months || /\b(installment|instalment|easy payment plans?|settlement plans?)\b/.test(t)) {
    const n = months?.[1] ? Number(months[1]) : undefined;
    return n ? { offerType: "installment", value: n } : { offerType: "installment" };
  }

  if (/\b(buy\s*(one|1)\s*get\s*(one|1)|bogo|1\s*\+\s*1)\b/.test(t)) return { offerType: "bogo" };

  const percent = parsePercent(t);
  if (/\bcash\s?back\b/.test(t)) {
    return percent !== undefined ? { offerType: "cashback", value: percent } : { offerType: "cashback" };
  }
  if (percent !== undefined) return { offerType: "percent", value: percent };

  const fixed = /(?:rs\.?|lkr)\s*(\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?\s*(?:\/-)?\s*(?:off|discount|savings?)\b/.exec(t);
  if (fixed?.[1]) return { offerType: "fixed", value: parseLkrAmount(fixed[1]) };

  return { offerType: "other" };
}
