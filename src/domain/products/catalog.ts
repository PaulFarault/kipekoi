import { type ItemLine, isItem, type Receipt } from "../receipt.ts";
import { guessProduct, NOT_FOOD, OTHER_FOOD } from "./guess.ts";
import { type Product, type Products, productOf } from "./product.ts";

export interface CatalogProduct extends Product {
  category: string;
  /** The number of receipts it is on, and how it was sold on the last one. */
  receiptCount: number;
  last: { item: ItemLine; when: string } | null;
}

export interface CatalogSection {
  category: string;
  products: CatalogProduct[];
}

const VAGUE_CATEGORIES = [OTHER_FOOD, NOT_FOOD];

/** All the products, seen on a receipt or only known, by category: the vague ones at the end. */
export function catalogOf(products: Products, receipts: Receipt[]): CatalogSection[] {
  const seen = new Map<string, Pick<CatalogProduct, "receiptCount" | "last">>(
    Object.keys(products).map((label) => [label, { receiptCount: 0, last: null }]),
  );
  for (const { when, lines } of receipts.toSorted((a, b) => (a.when < b.when ? -1 : 1))) {
    const items = new Map(lines.filter(isItem).map((item) => [item.label, item]));
    for (const [label, item] of items) {
      const receiptCount = (seen.get(label)?.receiptCount ?? 0) + 1;
      seen.set(label, { receiptCount, last: { item, when } });
    }
  }

  const byCategory = new Map<string, CatalogProduct[]>();
  for (const [label, uses] of seen) {
    const { category } = guessProduct(label, uses.last?.item.vat);
    const section = byCategory.get(category) ?? [];
    section.push({ ...productOf(label, products), category, ...uses });
    byCategory.set(category, section);
  }
  const rank = (category: string) => VAGUE_CATEGORIES.indexOf(category);
  return [...byCategory]
    .map(([category, list]) => ({
      category,
      products: list.sort((a, b) => a.name.localeCompare(b.name, "fr")),
    }))
    .sort(
      (a, b) => rank(a.category) - rank(b.category) || a.category.localeCompare(b.category, "fr"),
    );
}
