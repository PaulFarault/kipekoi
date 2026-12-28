import { type Assignment, discountedItems } from "./assignment.ts";
import { type Cents, sum } from "./money.ts";
import { type ByName, type Name, samePeople, setOf } from "./people.ts";
import { isItem, type Line } from "./receipt.ts";

/**
 * How a line is divided, when not equally: in parts, or in exact amounts, without their sign.
 * Everybody concerned has a number, which may be 0.
 */
export interface Way {
  mode: "parts" | "amounts";
  values: ByName;
}

/** By position: lines that aren't there are divided equally. */
export type Ways = Record<number, Way>;

/**
 * The ways to use among those chosen: one chosen for other people than those of the line is
 * ignored, and a discount that nobody decided is divided in the proportions of its product.
 */
export function waysFor(
  lines: Line[],
  people: Assignment,
  decided: Record<number, Name[]>,
  chosen: Ways = {},
): Ways {
  const result: Ways = {};
  for (const { position } of lines) {
    const way = chosen[position];
    const concerned = people[position];
    if (way && concerned && samePeople(setOf(Object.keys(way.values)), concerned))
      result[position] = way;
  }

  const items = lines.filter(isItem);
  for (const line of lines) {
    if (line.kind !== "discount" || decided[line.position]) continue;
    delete result[line.position];
    const concerned = people[line.position];
    const targets = discountedItems(line, items);
    const way = targets.length ? result[targets[0].position] : undefined;
    const isClear =
      way &&
      concerned &&
      targets.every(({ position }) => {
        const itsPeople = people[position];
        return (
          itsPeople && samePeople(itsPeople, concerned) && areProportional(result[position], way)
        );
      });
    if (isClear) result[line.position] = { mode: "parts", values: way.values };
  }
  return result;
}

function areProportional(a: Way | undefined, b: Way): boolean {
  if (!a) return false;
  const [totalA, totalB] = [sum(Object.values(a.values)), sum(Object.values(b.values))];
  return Object.keys(a.values).every((name) => a.values[name] * totalB === b.values[name] * totalA);
}

/** The cents still to give to somebody, or given in excess if negative. */
export const leftOver = (amount: Cents, way: Pick<Way, "values"> & { mode: string }): Cents =>
  way.mode === "amounts" ? Math.abs(amount) - sum(Object.values(way.values)) : 0;
