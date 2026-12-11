import type { Category } from "../schemas";

/**
 * Keyword rules, checked in order; the first match wins. Order matters:
 * - fuel/online/supermarket before generic words ("food city" is a supermarket, not dining)
 * - dining's strong words before hotels ("buffet at Cinnamon Grand hotel" is dining)
 */
const RULES: [Category, RegExp][] = [
  ["fuel", /\b(fuel|petrol|diesel|filling station|lanka ioc|ceypetco)\b/],
  ["online", /\b(online|e-?commerce|website|web ?store|daraz|kapruka|ikman|app store|google play|uber ?eats|pickme food)\b/],
  ["supermarket", /\b(supermarkets?|grocery|groceries|keells|food ?city|arpico|glomark|spar|laugfs super)\b/],
  ["dining", /\b(dining|dine|restaurants?|caf[eé]s?|coffee|buffets?|lunch|dinner|breakfast|brunch|food|pizza|burgers?|bakery|bakeries|pastry|pastries|cupcakes?|high tea|ice cream|baskin|popeyes|delifrance|cakes?|kfc|mcdonald'?s|bars?|pubs?|bistro)\b/],
  ["hotels", /\b(hotels?|resorts?|villas?|bungalows?|accommodation|room bookings?|reservations?|rooms?|stays?|boutique hotel|guest ?house|full board|half board|bed and breakfast)\b/],
  ["travel", /\b(travel|airports?|lounge|fast ?track|dragonpass|limousine|e-?sim|airlines?|air ?tickets?|flights?|tours?|holidays?|visa services|cruise|srilankan airlines|emirates|qatar airways|railway)\b/],
  ["electronics", /\b(electronics?|mobile phones?|smartphones?|phones?|laptops?|computers?|appliances?|televisions?|tv|camera|singer|abans|softlogic|damro electronics)\b/],
  ["home", /\b(home|furniture|furnishing|d[eé]cor|kitchen|hardware|paints?|mattress(es)?|curtains?|damro|tiles|bathware)\b/],
  ["fashion", /\b(fashion|duty free|department stores?|shopping|outlets?|evening wear|body shop|clothing|clothes|apparel|textiles?|sarees?|shoes|footwear|jewell?e?ry|watches|eyewear|optic(al|ians)?|cosmetics|beauty|odel|fashion bug|cool planet|nolimit)\b/],
  ["health", /\b(health(care)?|cancer|fertility|hospitals?|medical|pharmacy|pharmacies|clinic|dental|channell?ing|wellness|fitness|gym|laboratory|lab tests?)\b/],
  ["automotive", /\b(automotive|vehicles?|cars?|tyres?|tires?|auto ?mobile|motor|service station|car wash|batter(y|ies))\b/],
  ["leisure", /\b(leisure|massage|foot ?rub|stadium|muay thai|retreat|spa|salons?|cinemas?|movies?|entertainment|theme park|water park|concerts?|events?|tickets?|gaming|bowling|lifestyle)\b/],
];

/** Map a bank's category label or offer text to our Category. Falls back to "other". */
export function parseCategory(text: string | null | undefined): Category {
  if (!text) return "other";
  const t = text.toLowerCase();
  for (const [category, re] of RULES) {
    if (re.test(t)) return category;
  }
  return "other";
}
