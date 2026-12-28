import { assign, isShared } from "./assignment.ts";
import type { Choice } from "./choice.ts";
import type { Division } from "./division.ts";
import type { Cents } from "./money.ts";
import { type ByName, type Group, isOnly, type Name, setOf } from "./people.ts";
import type { Products } from "./products/product.ts";
import type { Line } from "./receipt.ts";
import { leftOver } from "./ways.ts";

export type Mode = "equal" | "parts" | "amounts";

/** How a line, or the whole expense, is divided. Only the people included have a value. */
export interface LineDivision {
  mode: Mode;
  values: ByName;
}

/** Makes another division of the one of a line. */
export type Edit = (current: LineDivision, line: Pick<Line, "amount">) => LineDivision;

const oneEach = (names: Name[]): ByName => Object.fromEntries(names.map((name) => [name, 1]));

/** Somebody added to an exact division gets what is left, and somebody left alone everything. */
export const including =
  (name: Name, isIn: boolean): Edit =>
  ({ mode, values }, { amount }) => {
    const { [name]: _, ...others } = values;
    if (mode !== "amounts") return { mode, values: isIn ? { ...others, [name]: 1 } : others };
    if (isIn) {
      const left = Math.max(0, leftOver(amount, { mode, values: others }));
      return { mode, values: { ...others, [name]: left } };
    }
    const [alone, ...more] = Object.keys(others);
    return { mode, values: alone && !more.length ? { [alone]: Math.abs(amount) } : others };
  };

export const giving =
  (name: Name, n: number): Edit =>
  ({ mode, values }) => ({ mode, values: name in values ? { ...values, [name]: n } : values });

/** Starts from equal parts, or from the amounts these people have now. */
export const inMode =
  (mode: Mode, shares: ByName): Edit =>
  ({ values }) => {
    const names = Object.keys(values);
    if (mode !== "amounts") return { mode, values: oneEach(names) };
    return {
      mode,
      values: Object.fromEntries(names.map((name) => [name, Math.abs(shares[name] ?? 0)])),
    };
  };

export const inPartsFor =
  (mode: "equal" | "parts", names: Name[]): Edit =>
  () => ({
    mode,
    values: oneEach(names),
  });

export function lineDivision({ people, ways }: Division, { position }: Line): LineDivision {
  return ways[position] ?? { mode: "equal", values: oneEach(people[position] ?? []) };
}

export const isDecided = (choice: Choice, { position }: Line): boolean =>
  choice.decided[position] !== undefined;

/** The shared lines divided on their own: a discount follows its product unless decided. */
export const ownLines = (choice: Choice, { sharedLines }: Division): Line[] =>
  sharedLines.filter((line) => line.kind === "item" || isDecided(choice, line));

/** How all the lines are divided, or null if they differ or have exact amounts. */
export function commonDivision(choice: Choice, division: Division): LineDivision | null {
  const [first, ...others] = ownLines(choice, division).map((line) => lineDivision(division, line));
  if (!first || first.mode === "amounts") return null;
  const names = Object.keys(first.values);
  const isAlike = others.every(
    ({ mode, values }) =>
      mode === first.mode &&
      Object.keys(values).length === names.length &&
      names.every((name) => values[name] === first.values[name]),
  );
  return isAlike ? first : null;
}

/**
 * The choice with these lines divided otherwise, item by item. Null if one would then only be
 * for the user: it wouldn't be shared any more.
 */
export function withLinesDivided(
  choice: Choice,
  division: Division,
  lines: Line[],
  edit: Edit,
  me: Name,
): Choice | null {
  const { whole: _, ...rest } = choice;
  const decided = { ...choice.decided };
  const ways = { ...choice.ways };
  for (const line of lines) {
    const { mode, values } = edit(lineDivision(division, line), line);
    const names = setOf(Object.keys(values));
    if (!names.length || isOnly(names, me)) return null;
    decided[line.position] = names;
    if (mode === "equal") delete ways[line.position];
    else ways[line.position] = { mode, values };
  }
  return { ...rest, decided, ways };
}

/** The choice with exact amounts for the whole expense. Null if it is only for who paid. */
export function withWhole(choice: Choice, values: ByName, payer: Name): Choice | null {
  const names = setOf(Object.keys(values));
  return !names.length || isOnly(names, payer) ? null : { ...choice, whole: values };
}

/** The choice with a line ticked or not: divided equally again. */
export function withLineFor(choice: Choice, { position }: Line, names: Name[]): Choice {
  const { [position]: _, ...ways } = choice.ways ?? {};
  return { ...choice, decided: { ...choice.decided, [position]: names }, ways };
}

/** The choice with a line as usual again: a discount then follows its product. */
export function withoutDecision(choice: Choice, { position }: Line): Choice {
  const { [position]: _, ...decided } = choice.decided;
  const { [position]: __, ...ways } = choice.ways ?? {};
  return { ...choice, decided, ways };
}

/** Whether a discount would still be shared if it followed its product. */
export function canFollow(
  choice: Choice,
  discount: Line,
  lines: Line[],
  { products, ...group }: Group & { products: Products },
): boolean {
  const { decided } = withoutDecision(choice, discount);
  return isShared(assign(lines, products, decided, group)[discount.position], group.me);
}

/** The amounts to start from for the whole expense. */
export const wholeAmounts = (names: Name[], shares: ByName): Record<Name, Cents> =>
  Object.fromEntries(names.map((name) => [name, Math.max(0, shares[name] ?? 0)]));
