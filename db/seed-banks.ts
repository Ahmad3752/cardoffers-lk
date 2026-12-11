import type { banks } from "./schema";

/** Banks from docs/SOURCES.md. `enabled` flips on as each adapter lands. */
export const BANKS: (typeof banks.$inferInsert)[] = [
  { id: "sampath", name: "Sampath Bank", shortName: "Sampath", websiteUrl: "https://www.sampath.lk", offersUrl: "https://www.sampath.lk/sampath-cards/credit-card-offer", sourceType: "json" },
  { id: "hnb", name: "Hatton National Bank", shortName: "HNB", websiteUrl: "https://www.hnb.lk", offersUrl: "https://www.hnb.lk/personal/promotions/card-promotions", sourceType: "json" },
  { id: "dfcc", name: "DFCC Bank", shortName: "DFCC", websiteUrl: "https://www.dfcc.lk", offersUrl: "https://www.dfcc.lk/cards/card-offers", sourceType: "html" },
  { id: "peoples-bank", name: "People's Bank", shortName: "People's", websiteUrl: "https://www.peoplesbank.lk", offersUrl: "https://www.peoplesbank.lk/special-offers/", sourceType: "html" },
  { id: "ndb", name: "National Development Bank", shortName: "NDB", websiteUrl: "https://www.ndbbank.com", offersUrl: "https://www.ndbbank.com/cards/card-offers", sourceType: "html" },
  { id: "seylan", name: "Seylan Bank", shortName: "Seylan", websiteUrl: "https://www.seylan.lk", offersUrl: "https://www.seylan.lk/promotions/cards?type[]=credit_card", sourceType: "html" },
  { id: "pan-asia", name: "Pan Asia Bank", shortName: "Pan Asia", websiteUrl: "https://www.pabcbank.com", offersUrl: "https://www.pabcbank.com/card-offers/", sourceType: "html" },
  { id: "union-bank", name: "Union Bank of Colombo", shortName: "Union", websiteUrl: "https://www.unionb.com", offersUrl: "https://www.unionb.com/credit-cards-offers/", sourceType: "html" },
  { id: "cargills", name: "Cargills Bank", shortName: "Cargills", websiteUrl: "https://www.cargillsbank.com", offersUrl: "https://www.cargillsbank.com/products/cargills-bank-cards-promotions/", sourceType: "html" },
  { id: "nsb", name: "National Savings Bank", shortName: "NSB", websiteUrl: "https://www.nsb.lk", offersUrl: "https://www.nsb.lk/category/card-offers/", sourceType: "html" },
  { id: "commercial-bank", name: "Commercial Bank of Ceylon", shortName: "ComBank", websiteUrl: "https://www.combank.lk", offersUrl: "https://www.combank.lk/rewards-promotions", sourceType: "html" },
  { id: "boc", name: "Bank of Ceylon", shortName: "BOC", websiteUrl: "https://www.boc.lk", offersUrl: "https://www.boc.lk/personal-banking/card-offers", sourceType: "html" },
  { id: "ntb", name: "Nations Trust Bank", shortName: "NTB", websiteUrl: "https://www.nationstrust.com", offersUrl: "https://www.nationstrust.com/promotions", sourceType: "html" },
  { id: "hsbc", name: "HSBC Sri Lanka", shortName: "HSBC", websiteUrl: "https://www.hsbc.lk", offersUrl: "https://www.hsbc.lk/credit-cards/offers/", sourceType: "html" },
  { id: "scb", name: "Standard Chartered Sri Lanka", shortName: "StanChart", websiteUrl: "https://www.sc.com/lk/", offersUrl: "https://www.sc.com/lk/", sourceType: "html" },
];
