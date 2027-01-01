import type { Cents } from "./money.ts";

interface BaseLine {
  /** From 1, in the order of the receipt. */
  position: number;
  /** The name as printed, abbreviated and cut at 20 characters. */
  label: string;
  amount: Cents;
  /** Where it is among the rows of the receipt: one, or two when the quantity has its own. */
  rows: number[];
}

export interface ItemLine extends BaseLine {
  kind: "item";
  quantity: number;
  unit: "piece" | "kg";
  unitPrice: Cents;
  /** The rate as printed, such as "5,50". */
  vat: string;
}

/** Its amount is negative. */
export interface DiscountLine extends BaseLine {
  kind: "discount";
}

export type Line = ItemLine | DiscountLine;

export interface Receipt {
  /** From what is printed: date, time, store, till and ticket. */
  id: string;
  /** Local time, as YYYY-MM-DDTHH:MM:SS. */
  when: string;
  total: Cents;
  lines: Line[];
  /** The text of each printed row, from top to bottom. */
  rows: string[];
  /** The number of the loyalty card, if any. */
  card: string | null;
}

export const isItem = (line: Line): line is ItemLine => line.kind === "item";

/** When a receipt was printed, from its id, or null if it isn't one. */
export function whenOfId(id: string): string | null {
  const match = id.match(/^(\d{4})(\d\d)(\d\d)-(\d\d)(\d\d)(\d\d)-/);
  if (!match) return null;
  const [, year, month, day, hour, minute, second] = match;
  return `${year}-${month}-${day}T${hour}:${minute}:${second}`;
}
