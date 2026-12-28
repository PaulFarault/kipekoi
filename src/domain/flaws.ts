import type { Division } from "./division.ts";
import { formatEuros } from "./format.ts";
import type { Cents } from "./money.ts";
import { isOnly, type Name } from "./people.ts";
import { type Products, productName } from "./products/product.ts";
import type { Line } from "./receipt.ts";
import { leftOver, type Way } from "./ways.ts";

/** Why an amount can't be entered as it is divided, or null. */
export function flawOf(amount: Cents, way: Way | undefined, payer: Name, me: Name): string | null {
  if (!way) return null;
  const left = leftOver(amount, way);
  if (left)
    return left > 0 ? `reste ${formatEuros(left)} à répartir` : `${formatEuros(-left)} de trop`;
  if (Object.entries(way.values).some(([name, n]) => name !== payer && n > 0)) return null;
  if (!way.values[payer]) return "pour personne";
  return `seulement pour ${payer === me ? "vous" : payer}`;
}

/** What prevents entering the expense as it is divided, or null. */
export function expenseFlaw(division: Division, me: Name, products: Products): string | null {
  const { whole, payer, total, shares, sharedLines, ways } = division;
  if (whole) return flawOf(total, { mode: "amounts", values: whole }, payer, me);
  for (const line of sharedLines) {
    const flaw = flawOf(line.amount, ways[line.position], me, me);
    if (flaw) return `« ${lineName(line, products)} » : ${flaw}`;
  }
  if (isOnly(Object.keys(shares), payer))
    return `la dépense est seulement pour ${payer}, qui l'a payée`;
  return null;
}

export const lineName = (line: Line, products: Products): string =>
  line.kind === "discount" ? "Remise" : productName(line.label, products);
