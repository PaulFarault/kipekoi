import assert from "node:assert/strict";
import test from "node:test";
import { type AppState, isReady } from "../src/domain/app-state.ts";
import { matchMembers, memberOfUser, withTricount } from "../src/domain/membership.ts";
import { everyoneIn } from "../src/domain/people.ts";
import { exportChoices, importChoices, replaceChoices } from "../src/domain/transfer.ts";
import { ALL, choiceOf, EMPTY, RECEIPT, stateWith, throughFile } from "./example.ts";

const KNOWN = [
  { uuid: "1", name: "Ana B." },
  { uuid: "2", name: "bob" },
  { uuid: "3", name: "Dan" },
];
const COLOC = { link: "x", title: "Coloc", known: KNOWN };
const fileOf = (state: AppState) => throughFile(exportChoices(state, []));

test("people are found among the members by name, unless chosen", () => {
  const members = [
    { uuid: "1", name: "ana" },
    { uuid: "2", name: "Robert" },
    { uuid: "3", name: "Cid" },
  ];
  assert.deepEqual(matchMembers(ALL, members), { Ana: "1", Cid: "3" });
  assert.deepEqual(matchMembers(ALL, members, { Bob: "2", Cid: "gone" }), {
    Ana: "1",
    Bob: "2",
    Cid: "3",
  });
});

test("the people are those of the Tricount", () => {
  const state = withTricount(EMPTY, COLOC, "2");
  assert.deepEqual(everyoneIn(state), ["bob", "Ana B.", "Dan"]);
  assert.deepEqual(state.tricount.members, { "Ana B.": "1", bob: "2", Dan: "3" });
  assert.deepEqual([isReady(EMPTY), isReady(state)], [false, true]);
  assert.throws(() => withTricount(EMPTY, COLOC, "gone"), /qui vous êtes/);
  const twins = { ...COLOC, known: [...KNOWN, { uuid: "4", name: "Dan" }] };
  assert.throws(() => withTricount(EMPTY, twins, "1"), /même nom/);
});

test("the choices made follow those who are recognised", () => {
  const choice = choiceOf({
    id: "x",
    decided: { 1: ["Ana", "Bob"], 2: ["Cid"] },
    ways: { 1: { mode: "parts", values: { Ana: 1, Bob: 2 } } },
    whole: { Ana: 1, Bob: 2 },
    payer: "Bob",
    final: { 1: ["Bob"] },
  });
  const before = stateWith(choice);
  assert.equal(memberOfUser(before, KNOWN), undefined);
  // Ana says who she is, Bob is found by name, and Cid isn't there any more.
  const state = withTricount(before, COLOC, "1");
  assert.deepEqual(state.choices.get("x"), {
    ...choice,
    decided: { 1: ["Ana B.", "bob"], 2: ["Cid"] },
    ways: { 1: { mode: "parts", values: { "Ana B.": 1, bob: 2 } } },
    whole: { "Ana B.": 1, bob: 2 },
    payer: "bob",
    final: { 1: ["bob"] },
  });

  // Renamed in the Tricount: still the same person.
  const known = KNOWN.map((member) =>
    member.uuid === "2" ? { uuid: "2", name: "Robert" } : member,
  );
  assert.equal(memberOfUser(state, known), "1");
  const renamed = withTricount(state, { ...COLOC, known }, "1");
  assert.deepEqual(renamed.choices.get("x")?.decided[1], ["Ana B.", "Robert"]);
});

test("exported choices can be imported, without undoing what is confirmed", () => {
  const confirmed = choiceOf({ id: "x", status: "confirmed", final: { 1: ["Bob"] } });
  const file = fileOf(stateWith(confirmed, choiceOf({ id: "y", decided: { 2: ["Cid"] } })));
  assert.deepEqual(importChoices(EMPTY, file).state, stateWith(...file.choices));

  const here = stateWith({ ...confirmed, final: { 1: ["Cid"] } });
  const { state, added, kept } = importChoices(here, file);
  assert.deepEqual([added, kept, state.choices.get("x")?.final], [1, 1, { 1: ["Cid"] }]);
});

test("imported choices follow the people of the Tricount", () => {
  const here = withTricount(stateWith(), COLOC, "1");
  const file = fileOf(stateWith(choiceOf({ id: "x", decided: { 1: ["Ana", "Bob"] } })));
  const { state, added } = importChoices(here, file);
  assert.deepEqual([added, everyoneIn(state)], [1, ["Ana B.", "bob", "Dan"]]);
  assert.deepEqual(state.tricount, here.tricount);
  assert.deepEqual(state.choices.get("x")?.decided, { 1: ["Ana B.", "bob"] });
  const ofBob = { ...file, me: "Bob", others: ["Ana"] };
  assert.throws(() => importChoices(here, ofBob), /choix de Bob/);
});

test("a file has the totals of the receipts, but not the receipts", () => {
  const file = throughFile(exportChoices(stateWith(choiceOf(), choiceOf({ id: "x" })), [RECEIPT]));
  assert.deepEqual(file.choices, [choiceOf({ total: RECEIPT.total }), choiceOf({ id: "x" })]);
  assert.doesNotMatch(JSON.stringify(file), /999888/); // the loyalty card
  // Still there when exported again, without the receipt.
  const { state } = importChoices(EMPTY, file);
  assert.deepEqual(exportChoices(state, []).choices, file.choices);
});

test("a file has what each shared receipt cost, as it is now", () => {
  const final = { 1: ["Bob"], 2: ["Ana"], 3: ["Ana"], 4: ["Ana"] };
  const shared = stateWith(choiceOf({ status: "done", final }));
  const file = throughFile(exportChoices(shared, [RECEIPT]));
  assert.deepEqual([file.choices[0].total, file.choices[0].cost], [1125, 325]);
  assert.equal(exportChoices(importChoices(EMPTY, file).state, []).choices[0].cost, 325);
  const again = stateWith(choiceOf({ cost: 325 })); // reopened since
  assert.equal(exportChoices(again, [RECEIPT]).choices[0].cost, undefined);
  // When it replaces others, from the receipts here.
  const { state } = replaceChoices(EMPTY, fileOf(shared), [RECEIPT]);
  assert.equal(state.choices.get(RECEIPT.id)?.cost, 325);
});

test("the choices of a file can replace all those here", () => {
  const confirmed = choiceOf({ status: "confirmed", final: { 1: ["Bob"] } });
  const here = withTricount(stateWith(confirmed, choiceOf({ id: "old" })), COLOC, "1");
  const file = { ...fileOf(stateWith(choiceOf())), products: { PAIN: { split: "payer" } } };
  const { state, added, kept } = replaceChoices(here, file, [RECEIPT]);
  assert.deepEqual([added, kept], [1, 0]);
  assert.deepEqual([...state.choices.values()], [choiceOf({ total: RECEIPT.total })]);
  assert.deepEqual(state.products, { PAIN: { split: "payer" } });
  assert.deepEqual(state.tricount, here.tricount);
  assert.throws(() => replaceChoices(here, { ...file, version: 2 }, []), /version/);
});

test("the rules come with the choices, except from an old file", () => {
  const rule = { id: "1", name: "Viande", words: ["boeuf"], share: "payer" as const };
  const file = fileOf({ ...stateWith(), rules: [rule] });
  assert.deepEqual(importChoices(EMPTY, file).state.rules, [rule]);
  const { rules: _, ...old } = file;
  const here = { ...EMPTY, rules: [{ ...rule, name: "Ici" }] };
  assert.equal(importChoices(here, old).state.rules[0].name, "Ici");
  const { rules } = importChoices(here, { ...old, sharedCategories: ["Pain"] }).state;
  assert.deepEqual(
    rules.filter(({ share }) => share === "everyone").map(({ name }) => name),
    ["Pain"],
  );
  assert.throws(() => importChoices(here, { ...old, rules: [{ ...rule, words: "" }] }), /groupes/);
});

test("a file that isn't right is refused", () => {
  const file = fileOf(stateWith());
  const check = (values: object, error: RegExp) =>
    assert.throws(() => importChoices(EMPTY, { ...file, ...values }), error);
  check({ format: "autre" }, /format/);
  check({ version: 2 }, /version/);
  check({ others: ["Bob", "Bob"] }, /double/);
  check({ products: { X: { split: "?" } } }, /produits/);
  const choice = choiceOf();
  for (const wrong of [
    { final: { 1: "Bob" } },
    { whole: { Ana: 0.5 } },
    { total: "11.25" },
    { cost: 0.5 },
    { ways: { 1: { mode: "parts", values: { Ana: -1 } } } },
    { status: "confirmed" },
  ]) {
    check({ choices: [{ ...choice, ...wrong }] }, /choix/);
  }
  assert.throws(() => importChoices(stateWith(), { ...file, me: "Zoé" }), /choix de Zoé/);
});
