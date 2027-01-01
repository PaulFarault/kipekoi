import type { Cents } from "../domain/money.ts";

/** A purchase, as the site's API lists it. */
export interface Transaction {
  transactionId: string;
  /** As displayed by the site, or in UTC. */
  date: string;
  amount: number | string;
}

/** What a row of the site's list shows: it doesn't have the id of its transaction. */
export interface Row {
  /** YYYY-MM-DDTHH:MM */
  when: string;
  total: Cents;
}

export const keyOf = ({ when, total }: Row): string => `${when} ${total}`;

const ROW = /(\d\d)\/(\d\d)\/(\d{4})\s*à\s*(\d\d?)h(\d\d)\s*(-?\d[\d\s.]*,\d\d)\s*€/;

/** Reads the text of a row of the list, or null if it isn't one. */
export function readRow(text: string): Row | null {
  const match = text.match(ROW);
  if (!match) return null;
  const [, day, month, year, hour, minute, amount] = match;
  return {
    when: `${year}-${month}-${day}T${hour.padStart(2, "0")}:${minute}`,
    total: Number(amount.replace(/[\s.,]/g, "")),
  };
}

export interface DisplayedRow extends Row {
  element: HTMLElement;
  price: HTMLElement;
}

export function displayedRows(page: Document): DisplayedRow[] {
  return [...page.querySelectorAll<HTMLElement>("#panel-tickets button")].flatMap((element) => {
    const row = readRow(element.textContent ?? "");
    const price = element.querySelector<HTMLElement>("h2");
    return row && price ? [{ ...row, element, price }] : [];
  });
}

const MONTHS = Array.from({ length: 12 }, (_, i) =>
  new Date(2000, i).toLocaleString("fr-FR", { month: "long" }),
);

/** Reads the title of a month, such as « Décembre 2026 », as YYYY-MM, or null if it isn't one. */
export function readMonth(text: string): string | null {
  const [, name, year] = text.trim().match(/^(\p{L}+)\s+(\d{4})$/u) ?? [];
  const index = MONTHS.indexOf(name?.toLowerCase());
  return index < 0 ? null : `${year}-${String(index + 1).padStart(2, "0")}`;
}

/** The titles that the site puts above the receipts of each month. */
export function displayedMonths(page: Document): Map<string, HTMLElement> {
  const months = new Map<string, HTMLElement>();
  for (const element of page.querySelectorAll<HTMLElement>(
    "#panel-tickets :not(button, button *)",
  )) {
    const month = element.childElementCount ? null : readMonth(element.textContent ?? "");
    if (month && !months.has(month)) months.set(month, element);
  }
  return months;
}

/** Never the wrong one: nothing rather than a doubt. */
const only = <T>(list: T[]): T | null => (list.length === 1 ? list[0] : null);

export const receiptOfRow = <T extends { when: string; total: Cents }>(
  { when, total }: Row,
  receipts: T[],
): T | null =>
  only(receipts.filter((receipt) => receipt.total === total && receipt.when.startsWith(when)));

export function transactionOfRow(
  { when, total }: Row,
  transactions: Transaction[],
): Transaction | null {
  const isAt = (time: string) => (transaction: Transaction) =>
    [transaction.date, inParis(transaction.date)].some((date) => date.startsWith(time));
  const sameDay = transactions
    .filter((t) => centsOf(t.amount) === total)
    .filter(isAt(when.slice(0, 10)));
  return only(sameDay) ?? only(sameDay.filter(isAt(when)));
}

const centsOf = (amount: number | string): Cents =>
  Math.round(Number(String(amount).replace(",", ".")) * 100);

const inParis = (date: string): string =>
  new Date(date).toLocaleString("sv", { timeZone: "Europe/Paris" }).replace(" ", "T");
