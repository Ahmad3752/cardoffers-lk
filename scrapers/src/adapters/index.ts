import { dfcc } from "./dfcc";
import { hnb } from "./hnb";
import type { BankAdapter } from "./types";

/** Every adapter that `npm run scrape` runs. Add new banks here. */
export const ADAPTERS: BankAdapter[] = [hnb, dfcc];
