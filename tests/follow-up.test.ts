import assert from "node:assert/strict";
import test from "node:test";
import { type Choice, type Entry, reopened } from "../src/domain/choice.ts";
import { divide } from "../src/domain/division.ts";
import {
  costOf,
  followUp,
  knownReceipts,
  obstacleTo,
  type TricountEntry,
} from "../src/domain/follow-up.ts";
import { withTricount } from "../src/domain/membership.ts";
import { receiptOfRow } from "../src/intermarche/receipt-list.ts";
import { ALL, choiceOf, ME, MEMBERS, RECEIPT, readyWith, stateWith } from "./example.ts";

/** Only the first line is shared. */
const FINAL = Object.fromEntries(RECEIPT.lines.map((l, i) => [l.position, i ? [ME] : ALL]));

const published = (id: string, entry: Partial<Entry> = {}): Choice =>
  choiceOf({ id, status: "done", final: FINAL, entry: { uuid: `u${id}`, sent: true, ...entry } });
const entryOf = (id: string, values: Partial<TricountEntry> = {}): TricountEntry => ({
  uuid: `u${id}`,
  title: "Fête",
  total: 900,
  date: "2026-12-06",
  payer: "2",
  category: "OTHER",
  shares: { 1: 300, 2: 600 },
  ...values,
});

test("what a receipt cost is what was paid, less the shares of the others", () => {
  const cost = (values: Partial<Choice>) => {
    const choice = choiceOf({ status: "done", final: FINAL, ...values });
    return costOf(RECEIPT, choice, stateWith());
  };
  const { shares } = divide(RECEIPT, choiceOf({ final: FINAL }), stateWith());
  assert.equal(cost({}), 1125 - shares.Bob - shares.Cid);
  assert.equal(cost({ whole: { Ana: 100, Bob: 700 } }), 425);
  assert.equal(cost({ whole: { Bob: 800 } }), 325);
  assert.equal(cost({ final: { 1: [ME], 2: [ME], 3: [ME], 4: [ME] } }), null);
  assert.equal(cost({ status: "review" }), null);
});

test("the list shows what was chosen for receipts that aren't here", () => {
  const live = { ...entryOf("a"), names: {} };
  const here = published(RECEIPT.id);
  const known = knownReceipts(
    [RECEIPT],
    readyWith(
      here,
      { ...published("20260115-185700-1-2-3", { live }), total: 3116, cost: 1 },
      choiceOf({ id: "20260115-185754-1-2-4", total: 854, cost: 1 }), // being sorted again
      { ...published("20260114-210128-1-2-3"), total: 3340, cost: 1200 },
      choiceOf({ id: "20260116-185754-1-2-5" }), // from a file without totals
      choiceOf({ id: "x", total: 100 }),
    ),
  );
  assert.deepEqual(
    known.map(({ when, status, cost, isHere }) => [when, status, cost, isHere]),
    [
      [RECEIPT.when, "done", costOf(RECEIPT, here, readyWith(here)), true],
      ["2026-01-15T18:57:00", "done", 3116 - 600, false],
      ["2026-01-15T18:57:54", "review", null, false],
      ["2026-01-14T21:01:28", "done", 1200, false],
    ],
  );
  // Two in the same minute: told apart by their totals.
  assert.equal(receiptOfRow({ when: "2026-01-15T18:57", total: 854 }, known)?.status, "review");
});

test("published receipts follow what became of their expense", () => {
  const { id } = RECEIPT;
  const choices = [
    published(id),
    published("gone"),
    published("far", { unsure: true }),
    choiceOf({ id: "hand", status: "done", final: FINAL }),
    { ...published("cut", { sent: false }), status: "confirmed" as const },
    { ...published("unsent", { sent: false }), status: "confirmed" as const },
  ];
  const now = { members: MEMBERS, entries: [entryOf(id), entryOf("cut")] };
  const [there, gone, cut, ...others] = followUp(choices, now);
  assert.deepEqual([there.id, gone.id, cut.id, others], [id, "gone", "cut", []]);
  assert.deepEqual(there.entry?.live?.names, { 1: "Ana", 2: "Bob" });
  assert.equal(costOf(RECEIPT, there, readyWith(there)), RECEIPT.total - 600);
  assert.deepEqual(
    [gone.status, gone.lost, gone.entry, gone.replaced],
    ["confirmed", true, undefined, ["ugone"]],
  );
  assert.deepEqual([cut.status, cut.entry?.sent], ["done", true]);
  assert.deepEqual(followUp([there], now), []); // nothing new
});

test("in another Tricount, no expense is thought deleted", () => {
  const state = readyWith(published("x"));
  const choicesIn = (link: string) =>
    withTricount(state, { link, title: "T", known: MEMBERS }, "1").choices;
  assert.equal(choicesIn("x").get("x")?.entry?.unsure, undefined);
  const moved = choicesIn("y");
  assert.deepEqual(moved.get("x")?.entry, { uuid: "ux", sent: true, unsure: true });
  assert.deepEqual(followUp(moved.values(), { members: MEMBERS, entries: [] }), []);
});

test("an expense isn't published again after reopening, nor twice by hand unnoticed", () => {
  const again = reopened(published("a"));
  assert.deepEqual(
    [again.status, again.final, again.entry, again.replaced],
    ["review", undefined, undefined, ["ua"]],
  );
  const obstacle = (values: Partial<TricountEntry>) => {
    const entries = [entryOf("z", { title: "Courses", date: "2026-12-05", total: 100, ...values })];
    const expense = { total: 100, when: "2026-12-05T10:20:30" };
    return obstacleTo({ uuid: "ub", replaced: again.replaced }, expense, entries);
  };
  assert.match(JSON.stringify(obstacle({ uuid: "ua", total: 5 })), /error.*supprimez-la/);
  assert.match(JSON.stringify(obstacle({})), /question.*« Courses »/);
  assert.equal(obstacle({ total: 101 }), null);
  assert.equal(obstacle({ uuid: "ub" }), null);
});
