import { type ItemLine, isItem, type Receipt } from "../receipt.ts";
import type { Habits } from "./habits.ts";
import { type Product, productOf } from "./product.ts";

/** How a product was sold, by label. */
export type Sales = Map<string, Pick<CatalogProduct, "receiptCount" | "last">>;

export interface CatalogProduct extends Product {
  /** The number of receipts it is on, and how it was sold on the last one. */
  receiptCount: number;
  last: { item: ItemLine; when: string } | null;
}

export function salesOf(receipts: Receipt[]): Sales {
  const seen: Sales = new Map();
  for (const { when, lines } of receipts.toSorted((a, b) => (a.when < b.when ? -1 : 1))) {
    const items = new Map(lines.filter(isItem).map((item) => [item.label, item]));
    for (const [label, item] of items) {
      const receiptCount = (seen.get(label)?.receiptCount ?? 0) + 1;
      seen.set(label, { receiptCount, last: { item, when } });
    }
  }
  return seen;
}

/** The products seen on a receipt, or that were changed: those bought the most often first. */
export function catalogOf(habits: Habits, sales: Sales): CatalogProduct[] {
  const never = { receiptCount: 0, last: null };
  return [...new Set([...sales.keys(), ...Object.keys(habits.products)])]
    .map((label) => ({ ...productOf(label, habits), ...(sales.get(label) ?? never) }))
    .sort(byUse);
}

const byUse = (a: CatalogProduct, b: CatalogProduct): number =>
  b.receiptCount - a.receiptCount || a.name.localeCompare(b.name, "fr");
