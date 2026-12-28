import {
  everyoneIn,
  type Group,
  isOnly,
  type Name,
  type People,
  samePeople,
  setOf,
} from "./people.ts";
import { type Products, usualShare } from "./products/product.ts";
import { wordPattern } from "./products/word-pattern.ts";
import { type DiscountLine, type ItemLine, isItem, type Line } from "./receipt.ts";

/** Who each line is for, by position: null when still to decide. */
export type Assignment = Record<number, People | null>;

/** Whether somebody else than the user is concerned. */
export const isShared = (people: People | null, me: Name): people is People =>
  people !== null && !isOnly(people, me);

/** Brands abbreviated differently on discounts and products. */
const BRANDS_ON_PRODUCTS: Record<string, string> = {
  CARTENOI: String.raw`CN\b`,
  LABELL: String.raw`LAB(ELL)?\b`,
};
const DISCOUNT_KIND = /^(\d+EME A -?\d+%|LOT DE \d+|\d+\+\d+|\d+%)\s*/;

/** The items a discount may be about, from the first of its words found in some. */
export function discountedItems(discount: DiscountLine, items: ItemLine[]): ItemLine[] {
  for (const [word] of discount.label.replace(DISCOUNT_KIND, "").matchAll(/\p{L}{3,}/gu)) {
    const pattern = wordPattern(String.raw`\b${BRANDS_ON_PRODUCTS[word] ?? word.slice(0, 4)}`);
    const found = items.filter((item) => pattern.test(item.label));
    if (found.length) return found;
  }
  return [];
}

/**
 * Who each line is for: as decided on this receipt, or else as usual for the product. A
 * discount follows its product.
 */
export function assign(
  lines: Line[],
  products: Products,
  decided: Record<number, Name[]>,
  group: Group,
): Assignment {
  const usual = { everyone: setOf(everyoneIn(group)), payer: [group.me], ask: null };
  const items = lines.filter(isItem);
  const result: Assignment = {};
  for (const { position, label } of items) {
    result[position] = decided[position]
      ? setOf(decided[position])
      : usual[usualShare(label, products)];
  }
  for (const line of lines) {
    if (line.kind !== "discount") continue;
    result[line.position] = decided[line.position]
      ? setOf(decided[line.position])
      : discountPeople(line, items, result, group.me);
  }
  return result;
}

function discountPeople(
  discount: DiscountLine,
  items: ItemLine[],
  known: Assignment,
  me: Name,
): People | null {
  const targets = discountedItems(discount, items).map(({ position }) => known[position]);
  const [first] = targets;
  if (
    first !== undefined &&
    targets.every((people) => people === first || (people && first && samePeople(people, first)))
  ) {
    return first;
  }
  // Unclear: only worth a question if something here isn't the user's alone.
  const possible = targets.length ? targets : items.map(({ position }) => known[position]);
  return possible.every((people) => people && isOnly(people, me)) ? [me] : null;
}
