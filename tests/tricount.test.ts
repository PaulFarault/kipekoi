import assert from "node:assert/strict";
import test from "node:test";
import type { Device } from "../src/tricount/api.ts";
import { categoryOf, isEmoji } from "../src/tricount/categories.ts";
import { TricountClient } from "../src/tricount/client.ts";
import { entryRequest, printedAmount } from "../src/tricount/entry.ts";
import { secretOfLink } from "../src/tricount/sharing-link.ts";

const EXPENSE = {
  uuid: "u",
  title: "T",
  when: "2026-12-05T10:20:30",
  payer: "a",
  shares: { a: 334, b: 667 },
};
const LOGIN = [
  { Token: { token: "s" } },
  { TokenDevice: { token: "d" } },
  { UserPerson: { id: 3 } },
];

/** A Tricount server that gives these answers, one after the other. */
function clientWith(answers: { status: number; json: unknown }[], device: Device) {
  const tokens: (string | undefined)[] = [];
  const saved: Device[] = [];
  const devices = {
    load: async () => device,
    save: async (next: Device) => {
      saved.push(next);
    },
  };
  const client = new TricountClient(devices, async (_, options) => {
    const { status, json } = answers[tokens.length];
    tokens.push(new Headers(options?.headers).get("X-Bunq-Client-Authentication") ?? undefined);
    return new Response(JSON.stringify(json), { status });
  });
  return { client, tokens, saved };
}

test("sharing links are recognised, nothing else", () => {
  for (const link of ["https://tricount.com/tABC123xyz", " tricount.com/fr/tABC123xyz?x=1 "]) {
    assert.equal(secretOfLink(link), "tABC123xyz");
  }
  for (const link of [
    "",
    "https://example.com/tABC123xyz",
    "https://tricount.com/",
    "https://tricount.com/a/../b",
  ]) {
    assert.throws(() => secretOfLink(link));
  }
});

test("an expense has exact amounts, for those concerned only", () => {
  assert.deepEqual([5, -5, 1224, 100].map(printedAmount), ["0.05", "-0.05", "12.24", "1.00"]);
  const expense = { ...EXPENSE, shares: { a: 5, b: 1219, c: 0 } };
  const request = entryRequest(expense, { currency: "EUR", attachment: 7 });
  assert.deepEqual(request.amount, { value: "-12.24", currency: "EUR" });
  assert.equal(request.date, "2026-12-05 10:20:30.000000");
  assert.deepEqual(request.attachment, [{ id: 7 }]);
  assert.deepEqual(
    request.allocations.map((a) => [a.membership_uuid, a.amount.value]),
    [
      ["a", "-0.05"],
      ["b", "-12.19"],
    ],
  );
  const negative = { ...EXPENSE, shares: { a: -1, b: 2 } };
  assert.throws(() => entryRequest(negative, { currency: "EUR" }));
});

test("parts are only sent if they are those of everyone concerned", () => {
  const ratios = (parts?: Record<string, number>) =>
    entryRequest({ ...EXPENSE, parts }, { currency: "EUR" }).allocations.map(
      (a) => a.share_ratio ?? a.type,
    );
  assert.deepEqual(ratios(), ["AMOUNT", "AMOUNT"]);
  assert.deepEqual(ratios({ a: 1 }), ["AMOUNT", "AMOUNT"]);
  assert.deepEqual(ratios({ a: 1, b: 2 }), [1, 2]);
});

test("categories are those of Tricount, or any emoji with a name", () => {
  const sent = (category?: string) => {
    const request = entryRequest({ ...EXPENSE, category }, { currency: "EUR" });
    return [request.category, request.category_custom];
  };
  assert.deepEqual(sent(), ["GROCERIES", undefined]);
  assert.deepEqual(sent("Café du coin ☕️"), ["OTHER", "Café du coin ☕️"]);
  assert.equal(categoryOf("TRANSPORT").emoji, "🚕");
  assert.deepEqual(categoryOf("Café du coin ☕️"), {
    emoji: "☕️",
    name: "Café du coin",
    isCustom: true,
  });
  for (const text of ["☕️", "☕", "🇫🇷", "👨‍👩‍👧"]) assert.equal(isEmoji(text), true, text);
  for (const text of ["a", "", "🎲🎲", "1"]) assert.equal(isEmoji(text), false, text);
});

test("the device is remembered, and failures are explained", async () => {
  const { client, tokens, saved } = clientWith(
    [
      { status: 200, json: { Response: LOGIN } },
      { status: 422, json: { Error: [{ error_description: "Please update your app" }] } },
    ],
    { app: "x", key: "k", token: "old" },
  );
  await assert.rejects(client.read("link"), /à la main/);
  assert.deepEqual([tokens, saved], [["old", "s"], [{ app: "x", key: "k", token: "d" }]]);
});

test("a failure of the network doesn't tell the link", async () => {
  const devices = { load: async () => ({ app: "x", key: "k" }), save: async () => {} };
  const client = new TricountClient(devices, async () => {
    throw new TypeError("link");
  });
  await assert.rejects(client.read("link"), /^Error: Tricount ne répond pas$/);
});

test("the expenses of a Tricount are read as they are now", async () => {
  const member = (uuid: string) => ({ RegistryMembershipNonUser: { uuid } });
  const amount = (value: string) => ({ value, currency: "EUR" });
  const entry = (values: object) => ({
    RegistryEntry: {
      uuid: "e",
      status: "ACTIVE",
      description: "Courses",
      date: "2026-12-05 10:20:30.000000",
      category: "GROCERIES",
      amount: amount("-10.01"),
      membership_owned: member("1"),
      allocations: [
        { membership: member("1"), amount: amount("-5.01") },
        { membership: member("2"), amount: amount("-5.00") },
        { membership: member("3"), amount: amount("0.00") },
      ],
      ...values,
    },
  });
  const Registry = {
    id: 1,
    title: "T",
    currency: "EUR",
    memberships: [],
    all_registry_entry: [
      entry({}),
      entry({ uuid: "f", status: "DELETED" }),
      entry({ uuid: "g", allocations: undefined }),
      entry({ uuid: "h", category: "OTHER", category_custom: "Jeux 🎲" }),
    ],
  };
  const answers = [LOGIN, [{ Registry }]].map((Response) => ({ status: 200, json: { Response } }));
  const { client } = clientWith(answers, { app: "x", key: "k" });
  const { entries } = await client.read("link");
  assert.deepEqual(entries[0], {
    uuid: "e",
    title: "Courses",
    date: "2026-12-05",
    total: 1001,
    payer: "1",
    category: "GROCERIES",
    shares: { 1: 501, 2: 500 },
  });
  assert.deepEqual(
    entries.slice(1).map(({ uuid, category, shares }) => [uuid, category, shares === null]),
    [
      ["g", "GROCERIES", true],
      ["h", "Jeux 🎲", false],
    ],
  );
});
