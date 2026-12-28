/** The addresses of the site, and what it sends to its own API. */

export const ORIGIN = "https://www.intermarche.com";
const RECEIPTS_PAGE = `${ORIGIN}/gestion-de-compte/mes-courses`;
export const RECEIPTS_TAB = `${RECEIPTS_PAGE}?tab=tickets`;
export const API = `${ORIGIN}/api/service/consommateur`;

/** The site only loads the list of receipts on the "tickets" tab of « Mes courses ». */
export function isReceiptsTab(address: string): boolean {
  const { origin, pathname, searchParams } = new URL(address);
  return (
    `${origin}${pathname}`.replace(/\/$/, "") === RECEIPTS_PAGE &&
    searchParams.get("tab") === "tickets"
  );
}

export const isOnSite = (address: string | undefined): boolean =>
  Boolean(address?.startsWith(`${ORIGIN}/`));

/** The customer that a request to the API is about, or null. */
export const customerOf = (address: string): string | null =>
  new URL(address).pathname.match(
    /^\/api\/service\/consommateur\/v\d+\/customers\/([^/]+)\/(?:transactions|receipts)/,
  )?.[1] ?? null;

export const listAddress = (customer: string): string =>
  `${API}/v2/customers/${customer}/transactions`;
export const transactionAddress = (customer: string, id: string): string =>
  `${API}/v1/customers/${customer}/transactions/${id}`;
export const receiptAddress = (customer: string, id: string): string =>
  `${API}/v1/customers/${customer}/receipts/${id}`;

/** The headers that the page adds itself: the browser supplies all the others. */
export const headersOfPage = (
  headers: { name: string; value?: string }[],
): Record<string, string> =>
  Object.fromEntries(
    headers
      .filter(({ name }) => /^(x-|accept$|content-type$)/i.test(name))
      .map(({ name, value = "" }) => [name, value]),
  );
