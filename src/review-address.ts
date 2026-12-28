import type { Row } from "./intermarche/receipt-list.ts";

/** The address of the page for the receipt of a row, and back. */
export const reviewAddress = ({ when, total }: Row): string =>
  `${browser.runtime.getURL("review.html")}?${new URLSearchParams({ when, total: String(total) })}`;

export function rowOfAddress(search: string): Row {
  const parameters = new URLSearchParams(search);
  return { when: parameters.get("when") ?? "", total: Number(parameters.get("total")) };
}
