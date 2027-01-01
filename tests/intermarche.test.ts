import assert from "node:assert/strict";
import test from "node:test";
import {
  customerOf,
  headersOfPage,
  isReceiptsTab,
  listAddress,
  RECEIPTS_TAB,
  receiptAddress,
} from "../src/intermarche/addresses.ts";
import {
  downloadReceipts,
  type SiteAnswer,
  SiteError,
  type SiteSession,
} from "../src/intermarche/download-receipts.ts";
import {
  type Row,
  readMonth,
  readRow,
  receiptOfRow,
  transactionOfRow,
} from "../src/intermarche/receipt-list.ts";

const SESSION: SiteSession = { customer: "me", headers: { "x-oauth": "t" } };

const answer = (status: number, body: unknown = ""): SiteAnswer => {
  const text = typeof body === "string" ? body : JSON.stringify(body);
  return { status, bytes: new TextEncoder().encode(text).buffer };
};
const receipts = (...list: [id: string, type: string][]) => ({
  receipt: list.map(([receiptId, type]) => ({ receiptId, type })),
});

/** Downloads from a site where `override` can replace any answer. */
async function download(override: (address: string) => SiteAnswer | null = () => null) {
  const calls: string[] = [];
  const pdfs = downloadReceipts("t", SESSION, async (address, headers) => {
    assert.deepEqual(headers, SESSION.headers);
    calls.push(address);
    const usual = address.includes("/transactions/")
      ? answer(200, receipts(["r0", "RECEIPT_TRANSACTION"], ["r1", "CREDIT_CARD_RECEIPT"]))
      : answer(200, `%PDF-1.7 ${address}`);
    return override(address) ?? usual;
  });
  const texts = pdfs.then((list) => list.map((bytes) => new TextDecoder().decode(bytes)));
  return { calls, result: await texts.catch((error: Error) => error) };
}

test("a transaction gives its receipts only", async () => {
  const one = await download();
  assert.deepEqual(one.result, [`%PDF-1.7 ${receiptAddress("me", "r0")}`]);
  assert.equal(one.calls.length, 2);
});

test("several receipts are all downloaded, or none", async () => {
  const two = (address: string) =>
    address.includes("/transactions/")
      ? answer(200, receipts(["r1", "RECEIPT_TRANSACTION"], ["r2", "RECEIPT_TRANSACTION"]))
      : null;
  const both = await download(two);
  assert.deepEqual(
    both.result,
    ["r1", "r2"].map((id) => `%PDF-1.7 ${receiptAddress("me", id)}`),
  );
  const damaged = await download((a) => (a.endsWith("/r2") ? answer(200, "garbage") : two(a)));
  assert.match(String(damaged.result), /pas un PDF/);
});

test("stops at the first refusal, and says when to reload the page", async () => {
  const page = "\n<!DOCTYPE html><title>captcha";
  const cases: [(address: string) => SiteAnswer | null, RegExp, boolean, number][] = [
    [() => answer(401), /expirée/, true, 1],
    [() => answer(403), /refusé/, false, 1],
    [() => answer(429), /refusé/, false, 1],
    [() => answer(200, page), /CAPTCHA/, true, 1],
    [(a) => (a.includes("/receipts/") ? answer(200, page) : null), /CAPTCHA/, true, 2],
    ...[{}, { receipt: null }, receipts(), receipts(["c", "CREDIT_CARD_RECEIPT"])].map(
      (body): [() => SiteAnswer, RegExp, boolean, number] => [
        () => answer(200, body),
        /pas \(encore\)/,
        false,
        1,
      ],
    ),
  ];
  for (const [override, message, canReload, count] of cases) {
    const { calls, result } = await download(override);
    assert.ok(result instanceof SiteError);
    assert.match(result.message, message);
    assert.deepEqual([result.canReload, calls.length], [canReload, count]);
  }
  assert.match(String((await download(() => answer(500))).result), /HTTP 500/);
});

test("nothing is asked before the site itself did", async () => {
  const send = () => assert.fail("nothing to send");
  await assert.rejects(
    downloadReceipts("t", null, send),
    (error) => error instanceof SiteError && error.canReload,
  );
});

test("recognises the tab with the receipts", () => {
  const page = "https://www.intermarche.com/gestion-de-compte/mes-courses";
  assert.equal(RECEIPTS_TAB, `${page}?tab=tickets`);
  const cases: [string, boolean][] = [
    [`${page}?tab=tickets`, true],
    [`${page}/?a=1&tab=tickets#x`, true],
    [page, false],
    [`${page}?tab=commandes`, false],
    [`${page}/123?tab=tickets`, false],
    ["https://www.intermarche.com/?tab=tickets", false],
  ];
  for (const [address, expected] of cases) assert.equal(isReceiptsTab(address), expected, address);
});

test("the customer and the headers of the page are recognised", () => {
  assert.equal(customerOf(listAddress("abc")), "abc");
  assert.equal(customerOf("https://www.intermarche.com/api/service/consommateur/v1/x"), null);
  const headers = [
    { name: "Cookie", value: "c" },
    { name: "x-oauth", value: "t" },
    { name: "Host", value: "h" },
  ];
  assert.deepEqual(headersOfPage(headers), { "x-oauth": "t" });
});

const ROW: Row = { when: "2026-12-05T09:06", total: 1818 };

test("the rows of the site are read", () => {
  const text = "Express Paris05/12/2026à 9h0618,18\u00a0€Voir mon ticket";
  assert.deepEqual(readRow(text), ROW);
  assert.equal(readRow("Express Paris05/12/2026à 12h541\u202f234,50\u00a0€")?.total, 123450);
  assert.equal(readRow("Afficher plus"), null);
});

test("the titles of the months are read", () => {
  assert.equal(readMonth(" Décembre 2026 "), "2026-12");
  assert.equal(readMonth("août 2025"), "2025-08");
  for (const text of ["Décembre", "Express 2026", "Tickets de mai 2026", ""])
    assert.equal(readMonth(text), null);
});

test("a row leads to its receipt, or to none", () => {
  const receipt = { when: "2026-12-05T09:06:31", total: 1818 };
  const others = [
    { ...receipt, total: 1819 },
    { ...receipt, when: "2026-12-05T09:07:00" },
  ];
  assert.equal(receiptOfRow(ROW, [receipt, ...others]), receipt);
  assert.equal(receiptOfRow(ROW, [receipt, { ...receipt }]), null);
});

test("a row leads to its transaction, or to none", () => {
  const at = (date: string, amount: number | string = 18.18) => ({
    transactionId: "t",
    date,
    amount,
  });
  const utc = at("2026-12-05T08:06:00.000Z");
  const local = at("2026-12-05T09:06:00");
  for (const right of [utc, local, at("2026-12-05"), at("2026-12-05", "18,18")]) {
    const all = [right, at("2026-12-05", 3), at("2026-12-04")];
    assert.equal(transactionOfRow(ROW, all), right);
  }
  assert.equal(transactionOfRow(ROW, [at("2026-12-05T17:00:00.000Z"), utc]), utc);
  assert.equal(transactionOfRow(ROW, [utc, { ...utc }]), null);
  // Just after midnight, the day in UTC is the one before.
  const night = at("2026-12-04T23:30:00.000Z");
  assert.equal(transactionOfRow({ ...ROW, when: "2026-12-05T00:30" }, [night]), night);
});
