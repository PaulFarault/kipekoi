import type { Status } from "./domain/choice.ts";
import type { Cents } from "./domain/money.ts";
import type { SiteSession } from "./intermarche/download-receipts.ts";
import type { Row, Transaction } from "./intermarche/receipt-list.ts";
import type { NewPdf } from "./storage/database.ts";

/** A receipt already here, for the site's list. */
export interface KnownReceipt {
  /** YYYY-MM-DDTHH:MM:SS */
  when: string;
  total: Cents;
  status: Status;
  /** What it cost the user, once something is shared. */
  cost: Cents | null;
}

export interface KnownList {
  isReady: boolean;
  transactions: Transaction[];
  receipts: KnownReceipt[];
}

/** What the background does for the pages of the extension and its scripts on the site. */
export interface BackgroundService {
  // For the site's list
  getSession(): SiteSession | null;
  getKnownList(): KnownList;
  /** The list was displayed: the expenses are followed, at most every hour. */
  listShown(): void;
  keepPdf(pdf: NewPdf): void;

  // For the window over the site, which can't do it itself
  isOverSite(): boolean;
  closeWindow(): void;
  /** Downloads again a receipt whose PDF wasn't kept. */
  fetchAgain(row: Row): void;

  // For all the pages of the extension
  /** Something was saved: tells the others. */
  changed(): void;
  followExpenses(): void;
  receiptDone(): void;
  /** Copies a PDF in the downloads folder, if that is wanted. */
  savePdf(receiptId: string): boolean;
  /** Copies all those still here, and tells how many. */
  savePdfs(): number;
}

/** What the script on the site's page does for the background. */
export interface SiteService {
  /** Something changed: here, or the page that the site displays. */
  refresh(): void;
  closeWindow(): void;
  fetchAgain(row: Row): void;
}

type Method<S> = keyof S & string;
type Argument<F> = F extends (...args: infer A) => unknown ? A : never;
type Result<F> = F extends (...args: never[]) => infer R ? R : never;

export type Handlers<S> = {
  [M in Method<S>]: (
    argument: Argument<S[M]>[0],
    tabId: number | undefined,
    tabAddress: string | undefined,
  ) => Result<S[M]> | Promise<Result<S[M]>>;
};

interface Message {
  method: string;
  argument?: unknown;
}

export const askBackground = <M extends Method<BackgroundService>>(
  method: M,
  ...[argument]: Argument<BackgroundService[M]>
): Promise<Result<BackgroundService[M]>> =>
  browser.runtime.sendMessage({ method, argument } satisfies Message);

export const askSite = <M extends Method<SiteService>>(
  tabId: number,
  method: M,
  ...[argument]: Argument<SiteService[M]>
): Promise<Result<SiteService[M]>> =>
  browser.tabs.sendMessage(tabId, { method, argument } satisfies Message);

/** Answers the messages. Rejections are passed on, with their text only. */
export function serve<S>(handlers: Handlers<S>): void {
  browser.runtime.onMessage.addListener(({ method, argument }: Message, { tab }) => {
    const handler = handlers[method as Method<S>];
    if (!handler) return undefined;
    return (async () => handler(argument as never, tab?.id, tab?.url))();
  });
}

/** Tells the other pages of the extension, and those of the site, that something was saved. */
export function announceChange(): void {
  askBackground("changed").catch(() => {}); // nobody may be there
}

export function onChange(action: () => void): void {
  browser.runtime.onMessage.addListener(({ method }: Message) => {
    if (method === "changed") action();
  });
}
