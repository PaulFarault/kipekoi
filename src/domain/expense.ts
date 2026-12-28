import { type Assignment, isShared } from "./assignment.ts";
import { type Cents, sum } from "./money.ts";
import { type ByName, type Name, setOf } from "./people.ts";
import type { Line } from "./receipt.ts";
import type { Ways } from "./ways.ts";

export interface Expense {
  total: Cents;
  /** Adds up to the total. */
  shares: ByName;
}

/**
 * What is shared of some lines, without the user's own items. Exact to the cent: those that
 * can't be divided go to whoever is owed the largest fraction, the user first.
 */
export function expenseOf(lines: Line[], people: Assignment, me: Name, ways: Ways = {}): Expense {
  const parts = lines.flatMap(({ position, amount }) => {
    const names = people[position];
    if (!isShared(names, me)) return [];
    const chosen = Object.entries(ways[position]?.values ?? {}).filter(([, n]) => n > 0);
    const weights = chosen.length ? chosen : names.map((name): [Name, number] => [name, 1]);
    return { amount, weights, divisor: sum(weights.map(([, n]) => n)) };
  });
  const total = sum(parts.map(({ amount }) => amount));

  // Counted in fractions of a cent small enough for everything to be whole.
  const unit = parts.reduce((n, { divisor }) => leastCommonMultiple(n, BigInt(divisor)), 1n);
  const exact = new Map<Name, bigint>();
  for (const { amount, weights, divisor } of parts) {
    for (const [name, n] of weights) {
      const share = (BigInt(amount) * unit * BigInt(n)) / BigInt(divisor);
      exact.set(name, (exact.get(name) ?? 0n) + share);
    }
  }

  const owed = setOf(exact.keys()).map((name) => {
    const fractions = exact.get(name) ?? 0n;
    const rest = ((fractions % unit) + unit) % unit;
    return { name, rest, cents: Number((fractions - rest) / unit) };
  });
  let left = total - sum(owed.map(({ cents }) => cents));
  const byRest = owed.toSorted(
    (a, b) => Number(b.rest - a.rest) || Number(b.name === me) - Number(a.name === me),
  );
  for (const share of byRest) {
    if (left <= 0) break;
    share.cents += 1;
    left -= 1;
  }
  return { total, shares: Object.fromEntries(owed.map(({ name, cents }) => [name, cents])) };
}

function leastCommonMultiple(a: bigint, b: bigint): bigint {
  let [x, y] = [a, b];
  while (y) [x, y] = [y, x % y];
  return (a * b) / x;
}
