import { type Assignment, assign, isShared } from "./assignment.ts";
import type { Choice } from "./choice.ts";
import { type Expense, expenseOf } from "./expense.ts";
import { type ByName, everyoneIn, type Group, type Name, setOf } from "./people.ts";
import type { Products } from "./products/product.ts";
import type { Line, Receipt } from "./receipt.ts";
import { type Ways, waysFor } from "./ways.ts";

/** Everything that follows from the choices made for a receipt. */
export interface Division extends Expense {
  people: Assignment;
  ways: Ways;
  sharedLines: Line[];
  /** The amounts chosen for the whole expense, if they were. */
  whole: ByName | null;
  /** The parts of each person, when all the lines are divided in the same ones. */
  parts: ByName | null;
  payer: Name;
  /** YYYY-MM-DDTHH:MM:SS */
  when: string;
}

export function divide(
  receipt: Receipt,
  choice: Choice,
  { products, ...group }: Group & { products: Products },
): Division {
  const { lines } = receipt;
  const everyone = everyoneIn(group);
  // Somebody may have left, which doesn't change what is confirmed.
  const isHere = (name: Name) => Boolean(choice.final) || everyone.includes(name);

  const people =
    choice.final ?? assign(lines, products, withoutMissing(choice.decided, everyone), group);
  const ways = waysFor(lines, people, choice.decided, choice.ways);
  const sharedLines = lines.filter(({ position }) => isShared(people[position], group.me));
  const whole = choice.whole && Object.keys(choice.whole).every(isHere) ? choice.whole : null;
  const { total, shares } = expenseOf(lines, people, group.me, ways);
  return {
    people,
    ways,
    sharedLines,
    whole,
    parts: whole ? null : commonParts(sharedLines, people, ways),
    total,
    shares: whole ? nonZero(whole) : shares,
    payer: choice.payer && isHere(choice.payer) ? choice.payer : group.me,
    when: `${choice.date ?? receipt.when.slice(0, 10)}${receipt.when.slice(10)}`,
  };
}

function withoutMissing(decided: Record<number, Name[]>, everyone: Name[]): Record<number, Name[]> {
  const entries = Object.entries(decided)
    .map(
      ([position, names]) => [position, names.filter((name) => everyone.includes(name))] as const,
    )
    .filter(([, names]) => names.length);
  return Object.fromEntries(entries);
}

const nonZero = (values: ByName): ByName =>
  Object.fromEntries(
    setOf(Object.keys(values))
      .filter((name) => values[name])
      .map((name) => [name, values[name]]),
  );

function commonParts(lines: Line[], people: Assignment, ways: Ways): ByName | null {
  const all = lines.map(({ position }) => {
    const way = ways[position];
    if (way?.mode === "amounts") return null;
    return nonZero(
      way?.values ?? Object.fromEntries((people[position] ?? []).map((name) => [name, 1])),
    );
  });
  const [first] = all;
  return first && all.every((parts) => JSON.stringify(parts) === JSON.stringify(first))
    ? first
    : null;
}
