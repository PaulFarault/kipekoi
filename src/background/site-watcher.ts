import { API, customerOf, headersOfPage, listAddress } from "../intermarche/addresses.ts";
import type { SiteSession } from "../intermarche/download-receipts.ts";
import type { Transaction } from "../intermarche/receipt-list.ts";

const REQUESTS: browser.webRequest.RequestFilter = {
  urls: [`${API}/*`],
  types: ["xmlhttprequest"],
};

/**
 * How the site calls its own API, and the transactions that it lists: its page doesn't tell
 * them apart. In memory only: never stored, logged nor displayed.
 */
export class SiteWatcher {
  #customer: string | null = null;
  #headers: Record<string, string> | null = null;
  #transactions = new Map<string, Transaction>();
  #onList: () => void;

  constructor(onList: () => void) {
    this.#onList = onList;
    browser.webRequest.onSendHeaders.addListener(
      ({ url, requestHeaders = [] }) => {
        if (this.#follow(customerOf(url))) this.#headers = headersOfPage(requestHeaders);
      },
      REQUESTS,
      ["requestHeaders"],
    );
    browser.webRequest.onBeforeRequest.addListener(
      ({ url, method, requestId }) => {
        const customer = customerOf(url);
        if (method !== "POST" || !customer || url !== listAddress(customer)) return;
        this.#follow(customer);
        this.#readList(requestId, customer);
      },
      REQUESTS,
      ["blocking"],
    );
  }

  get session(): SiteSession | null {
    return this.#customer && this.#headers
      ? { customer: this.#customer, headers: this.#headers }
      : null;
  }

  get transactions(): Transaction[] {
    return [...this.#transactions.values()];
  }

  /** Whether there is a customer. What is known of another one is forgotten. */
  #follow(customer: string | null): boolean {
    if (!customer) return false;
    if (customer !== this.#customer) {
      this.#customer = customer;
      this.#headers = null;
      this.#transactions.clear();
    }
    return true;
  }

  /** Reads the answer on its way: it goes through unchanged. */
  #readList(requestId: string, customer: string): void {
    const filter = browser.webRequest.filterResponseData(requestId);
    const parts: ArrayBuffer[] = [];
    filter.ondata = ({ data }) => {
      filter.write(data);
      parts.push(data);
    };
    filter.onstop = async () => {
      filter.close();
      try {
        const { transactions } = JSON.parse(await new Blob(parts).text());
        if (customer !== this.#customer) return;
        for (const { transactionId, date, amount } of transactions) {
          this.#transactions.set(transactionId, { transactionId, date, amount });
        }
        this.#onList();
      } catch {
        // Not a list: no buttons for it.
      }
    };
  }
}
