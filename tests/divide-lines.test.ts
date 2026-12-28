import assert from "node:assert/strict";
import test from "node:test";
import {
  canFollow,
  commonDivision,
  giving,
  including,
  inMode,
  inPartsFor,
  lineDivision,
  ownLines,
  wholeAmounts,
  withLineFor,
  withLinesDivided,
  withoutDecision,
  withWhole,
} from "../src/domain/divide-lines.ts";
import { divide } from "../src/domain/division.ts";
import { expenseFlaw, flawOf } from "../src/domain/flaws.ts";
import { ALL, choiceOf, ME, PRODUCTS, RECEIPT, stateWith } from "./example.ts";

const [POWDER, , BEER, DISCOUNT] = RECEIPT.lines;
const divisionOf = (choice = choiceOf()) => divide(RECEIPT, choice, stateWith());
const euros = (text: string) => text.replace(" €", "\u00a0€");

test("somebody added to exact amounts gets what is left, and alone gets everything", () => {
  const two = { mode: "amounts" as const, values: { Ana: 100, Bob: 150 } };
  const line = { amount: -300 };
  assert.deepEqual(including("Cid", true)(two, line).values, { Ana: 100, Bob: 150, Cid: 50 });
  assert.deepEqual(including("Bob", false)(two, line).values, { Ana: 300 });
  const inParts = { mode: "parts" as const, values: { Ana: 3, Bob: 2 } };
  assert.deepEqual(including("Cid", true)(inParts, line).values, { Ana: 3, Bob: 2, Cid: 1 });
  assert.deepEqual(including("Bob", false)(inParts, line).values, { Ana: 3 });
});

test("only those included can be given something", () => {
  const current = { mode: "parts" as const, values: { Ana: 1 } };
  assert.deepEqual(giving("Ana", 4)(current, BEER).values, { Ana: 4 });
  assert.deepEqual(giving("Bob", 4)(current, BEER).values, { Ana: 1 });
});

test("a line keeps its people in another mode", () => {
  const current = { mode: "parts" as const, values: { Ana: 3, Bob: 1 } };
  assert.deepEqual(inMode("equal", {})(current, BEER).values, { Ana: 1, Bob: 1 });
  assert.deepEqual(inMode("amounts", { Ana: 225, Bob: 75 })(current, BEER), {
    mode: "amounts",
    values: { Ana: 225, Bob: 75 },
  });
  assert.deepEqual(wholeAmounts(ALL, { Ana: -5, Bob: 10 }), { Ana: 0, Bob: 10, Cid: 0 });
});

test("lines are divided, unless one would only be for the user", () => {
  const choice = choiceOf({ whole: { Ana: 1, Bob: 799 } });
  const divided = withLinesDivided(
    choice,
    divisionOf(choice),
    [POWDER],
    inPartsFor("parts", ["Cid", "Ana"]),
    ME,
  );
  assert.deepEqual(divided?.decided, { 1: ["Ana", "Cid"] });
  assert.deepEqual(divided?.ways, { 1: { mode: "parts", values: { Cid: 1, Ana: 1 } } });
  assert.equal(divided?.whole, undefined);
  for (const names of [[ME], []]) {
    const edit = inPartsFor("equal", names);
    assert.equal(withLinesDivided(choice, divisionOf(choice), [POWDER], edit, ME), null);
  }
});

test("the whole expense can't be only for who paid it", () => {
  assert.equal(withWhole(choiceOf(), { Bob: 800 }, "Bob"), null);
  assert.deepEqual(withWhole(choiceOf(), { Bob: 800 }, ME)?.whole, { Bob: 800 });
});

test("the whole is divided at once when all the lines are alike", () => {
  const both = withLineFor(choiceOf(), BEER, ALL);
  const division = divisionOf(both);
  assert.deepEqual(
    ownLines(both, division).map(({ position }) => position),
    [1, 3], // the discount follows the beer
  );
  assert.deepEqual(commonDivision(both, division), {
    mode: "equal",
    values: { Ana: 1, Bob: 1, Cid: 1 },
  });
  const different = withLineFor(both, BEER, ["Ana", "Bob"]);
  assert.equal(commonDivision(different, divisionOf(different)), null);
});

test("a discount can be decided, then follow its product again", () => {
  const beer = withLineFor(choiceOf(), BEER, ALL);
  const decided = withLineFor(beer, DISCOUNT, ["Bob"]);
  assert.deepEqual(lineDivision(divisionOf(decided), DISCOUNT).values, { Bob: 1 });
  assert.equal(canFollow(decided, DISCOUNT, RECEIPT.lines, stateWith()), true);
  const again = withoutDecision(decided, DISCOUNT);
  assert.deepEqual(lineDivision(divisionOf(again), DISCOUNT).values, { Ana: 1, Bob: 1, Cid: 1 });
  // It wouldn't be shared any more.
  const alone = withLineFor(choiceOf(), DISCOUNT, ["Bob"]);
  assert.equal(canFollow(alone, DISCOUNT, RECEIPT.lines, stateWith()), false);
});

test("amounts that can't be entered are explained", () => {
  const flaw = (values: Record<string, number>, payer = ME) =>
    flawOf(300, { mode: "amounts", values }, payer, ME);
  assert.equal(flaw({ Ana: 100, Bob: 150 }), euros("reste 0,50 € à répartir"));
  assert.equal(flaw({ Ana: 200, Bob: 150 }), euros("0,50 € de trop"));
  assert.equal(flaw({ Ana: 300, Bob: 0 }), "seulement pour vous");
  assert.equal(flaw({ Bob: 300 }, "Bob"), "seulement pour Bob");
  assert.equal(flaw({ Ana: 100, Bob: 200 }), null);
  assert.equal(flawOf(300, { mode: "parts", values: { Ana: 0, Bob: 0 } }, ME, ME), "pour personne");
});

test("the first flaw prevents entering the expense", () => {
  const flaw = (choice = choiceOf()) => expenseFlaw(divisionOf(choice), ME, PRODUCTS);
  assert.equal(flaw(), null);
  const ways = { 3: { mode: "amounts" as const, values: { Ana: 0, Bob: 299, Cid: 0 } } };
  assert.equal(
    flaw(choiceOf({ decided: { 3: ALL }, ways })),
    euros("« Bière » : reste 0,01 € à répartir"),
  );
  assert.match(
    flaw(choiceOf({ decided: { 1: ["Bob"] }, payer: "Bob" })) ?? "",
    /seulement pour Bob/,
  );
  assert.match(flaw(choiceOf({ whole: { Ana: 1, Bob: 1 } })) ?? "", /reste/);
});
