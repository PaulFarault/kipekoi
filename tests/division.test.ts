import assert from "node:assert/strict";
import test from "node:test";
import { assign } from "../src/domain/assignment.ts";
import type { Choice } from "../src/domain/choice.ts";
import { divide } from "../src/domain/division.ts";
import { expenseOf } from "../src/domain/expense.ts";
import { withTricount } from "../src/domain/membership.ts";
import { sum } from "../src/domain/money.ts";
import type { ByName } from "../src/domain/people.ts";
import type { Line } from "../src/domain/receipt.ts";
import { leftOver, type Way } from "../src/domain/ways.ts";
import { ALL, choiceOf, ME, MEMBERS, PRODUCTS, RECEIPT, readyWith, stateWith } from "./example.ts";

const HABITS = { rules: [], products: PRODUCTS };
const GROUP = { me: ME, others: ["Bob", "Cid"] };
const parts = (values: ByName): Way => ({ mode: "parts", values });
const amounts = (values: ByName): Way => ({ mode: "amounts", values });
const lineOf = (position: number, amount: number): Line => ({
  position,
  amount,
  kind: "discount",
  label: "",
  rows: [],
});
const divisionOf = (choice: Partial<Choice>) => divide(RECEIPT, choiceOf(choice), stateWith());
const expenseWith = (choice: Partial<Choice>) => {
  const { total, shares } = divisionOf(choice);
  return { total, shares };
};

test("a discount follows its product, or is asked", () => {
  const { lines } = RECEIPT;
  assert.deepEqual(assign(lines, HABITS, {}, GROUP), { 1: ALL, 2: [ME], 3: [ME], 4: [ME] });
  assert.deepEqual(assign(lines, HABITS, { 3: ["Bob"] }, GROUP)[4], ["Bob"]);
  const unknown = { ...lineOf(5, -10), label: "REMISE ARTICLE" };
  assert.equal(assign([...lines, unknown], HABITS, {}, GROUP)[5], null);
});

test("shares are exact to the cent, the user gets the spare one first", () => {
  const lines = [lineOf(1, 100), lineOf(2, 50), lineOf(3, 999)];
  assert.deepEqual(expenseOf(lines, { 1: ALL, 2: ["Bob"], 3: [ME] }, ME), {
    total: 150,
    shares: { Ana: 34, Bob: 83, Cid: 33 },
  });
  assert.deepEqual(expenseOf(lines, { 1: ALL, 2: ["Ana", "Bob"], 3: null }, ME), {
    total: 150,
    shares: { Ana: 59, Bob: 58, Cid: 33 },
  });
  assert.deepEqual(expenseOf(lines, { 1: [ME], 2: [ME], 3: [ME] }, ME), { total: 0, shares: {} });
  for (let amount = -20; amount < 200; amount += 7) {
    const people = { 1: ALL, 2: ["Bob", "Cid"] };
    const { total, shares } = expenseOf([lineOf(1, amount), lineOf(2, 101)], people, ME);
    assert.equal(sum(Object.values(shares)), total);
  }
});

test("choices win over products, unless their people left; confirmed ones don't change", () => {
  assert.deepEqual(divisionOf({ decided: { 1: ["Bob"], 2: ["Zoé"] } }).people, {
    1: ["Bob"],
    2: [ME],
    3: [ME],
    4: [ME],
  });
  const final = { 1: ["Zoé"], 2: [ME], 3: ["Bob"], 4: [ME] };
  assert.deepEqual(divisionOf({ final, decided: { 1: ["Bob"] } }).people, final);
});

// The beer is 300, less 75 as a discount. The washing powder is 800, for everyone if not said.
const BEER = { 1: [ME], 3: ALL };

test("lines are divided in parts or amounts, exactly, and discounts as their product", () => {
  assert.deepEqual(expenseWith({ decided: BEER, ways: { 3: parts({ Ana: 0, Bob: 2, Cid: 1 }) } }), {
    total: 225,
    shares: { Bob: 150, Cid: 75 },
  });
  const ways = { 3: amounts({ Ana: 200, Bob: 100, Cid: 0 }) };
  assert.deepEqual(expenseWith({ decided: BEER, ways }).shares, { Ana: 150, Bob: 75 });
  assert.equal(leftOver(-75, divisionOf({ decided: BEER, ways }).ways[4]), 0);
  assert.deepEqual(expenseWith({ decided: { ...BEER, 4: ["Bob"] }, ways }).shares, {
    Ana: 200,
    Bob: 25,
  });
  const discount = { 4: amounts({ Ana: 0, Bob: 0, Cid: 75 }) };
  assert.deepEqual(expenseWith({ decided: { ...BEER, 4: ALL }, ways: discount }).shares, {
    Ana: 100,
    Bob: 100,
    Cid: 25,
  });
  for (let n = 1; n < 60; n += 7) {
    const { total, shares } = expenseWith({
      decided: { 1: ALL, 3: ALL },
      ways: {
        1: parts({ Ana: n, Bob: 7, Cid: 0 }),
        3: amounts({ Ana: n, Bob: 300 - n, Cid: 0 }),
      },
    });
    assert.deepEqual([total, sum(Object.values(shares))], [1025, 1025]);
  }
});

test("a way chosen for other people is ignored", () => {
  const ways = { 3: parts({ Ana: 5, Bob: 1, Cid: 1 }) };
  const { shares } = expenseWith({ decided: { 1: [ME], 3: ["Ana", "Bob"] }, ways });
  assert.deepEqual(shares, { Ana: 113, Bob: 112 });
});

test("what is left of an amount is known", () => {
  assert.equal(leftOver(300, amounts({ Ana: 100, Bob: 150 })), 50);
  assert.equal(leftOver(-75, amounts({ Ana: 80 })), -5);
  assert.equal(leftOver(300, parts({ Ana: 1 })), 0);
});

test("amounts can be chosen for the whole expense, until somebody leaves", () => {
  const choice = choiceOf({ decided: { 3: ALL }, whole: { Ana: 25, Bob: 1000, Cid: 0 } });
  assert.deepEqual(expenseWith(choice), { total: 1025, shares: { Ana: 25, Bob: 1000 } });
  const known = MEMBERS.filter(({ name }) => name !== "Cid");
  const without = withTricount(readyWith(choice), { link: "x", title: "Coloc", known }, "1");
  const { whole, shares } = divide(RECEIPT, choice, without);
  assert.deepEqual([whole, shares], [null, { Ana: 513, Bob: 512 }]);
});

test("the payer and the date can be changed", () => {
  const changed = divisionOf({ payer: "Bob", date: "2026-12-06" });
  assert.deepEqual([changed.payer, changed.when], ["Bob", "2026-12-06T10:20:30"]);
  const usual = divisionOf({});
  assert.deepEqual([usual.payer, usual.when], ["Ana", "2026-12-05T10:20:30"]);
  assert.equal(divisionOf({ payer: "Zoé" }).payer, "Ana");
});

test("parts are known when all is alike", () => {
  const twoForBob = parts({ Ana: 1, Bob: 2, Cid: 0 });
  const partsOf = (choice: Partial<Choice>) =>
    divisionOf({ decided: { 1: ALL, 3: ALL }, ...choice }).parts;
  assert.deepEqual(partsOf({}), { Ana: 1, Bob: 1, Cid: 1 });
  assert.deepEqual(partsOf({ ways: { 1: twoForBob, 3: twoForBob } }), { Ana: 1, Bob: 2 });
  assert.equal(partsOf({ ways: { 1: twoForBob } }), null);
  assert.equal(partsOf({ whole: { Ana: 25, Bob: 1000 } }), null);
});
