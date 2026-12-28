import assert from "node:assert/strict";
import test from "node:test";
import { type AppState, isReady } from "../src/domain/app-state.ts";
import { matchMembers, memberOfUser, withTricount } from "../src/domain/membership.ts";
import { everyoneIn } from "../src/domain/people.ts";
import { exportChoices, importChoices } from "../src/domain/transfer.ts";
import { ALL, choiceOf, EMPTY, stateWith, throughFile } from "./example.ts";

const KNOWN = [
  { uuid: "1", name: "Ana B." },
  { uuid: "2", name: "bob" },
  { uuid: "3", name: "Dan" },
];
const COLOC = { link: "x", title: "Coloc", known: KNOWN };
const fileOf = (state: AppState) => throughFile(exportChoices(state));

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
    { ways: { 1: { mode: "parts", values: { Ana: -1 } } } },
    { status: "confirmed" },
  ]) {
    check({ choices: [{ ...choice, ...wrong }] }, /choix/);
  }
  assert.throws(() => importChoices(stateWith(), { ...file, me: "Zoé" }), /choix de Zoé/);
});
