import { boc } from "./boc";
import { commercialBank } from "./commercial-bank";
import { dfcc } from "./dfcc";
import { hnb } from "./hnb";
import { ndb } from "./ndb";
import { nsb } from "./nsb";
import { ntb } from "./ntb";
import { panAsia } from "./pan-asia";
import { peoplesBank } from "./peoples-bank";
import { sampath } from "./sampath";
import { seylan } from "./seylan";
import { cargillsVia } from "./slcardoffers";
import { unionBank } from "./union-bank";
import type { BankAdapter } from "./types";

/** Every adapter that `npm run scrape` runs. Add new banks here. */
export const ADAPTERS: BankAdapter[] = [hnb, dfcc, peoplesBank, ndb, seylan, nsb, boc, ntb, commercialBank, panAsia, unionBank, sampath, cargillsVia];
