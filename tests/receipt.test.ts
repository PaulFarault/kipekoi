import assert from "node:assert/strict";
import test from "node:test";
import { parseReceipt } from "../src/domain/parse-receipt.ts";
import { RECEIPT, ROWS } from "./example.ts";

test("a receipt is read, and checked against its own figures", () => {
  const { id, when, total, card, lines } = RECEIPT;
  assert.deepEqual(
    [id, when, total, card],
    ["20261205-102030-10-002-0007", "2026-12-05T10:20:30", 1125, "999888"],
  );
  assert.deepEqual(
    lines.map((line) => [
      line.label,
      line.kind === "item" ? line.quantity : null,
      line.amount,
      line.rows,
    ]),
    [
      ["LESSIVE X", 1, 800, [4]],
      ["POMMES VRAC", 0.5, 100, [5, 6]],
      ["BIERE", 2, 300, [7, 8]],
      ["2EME A -50% BIERE", null, -75, [9]],
    ],
  );
});

test("the items are found whatever is printed above them", () => {
  const items = ROWS.slice(4);
  const weighed = ["POMMES VRAC", "4,000 kg X  2,00EURO/kg    8,00 EUR A", ...items.slice(1)];
  for (const above of [[], ["MAGASIN"], [...ROWS.slice(0, 3), "BONJOUR", ROWS[3], "OUVERT 7/7"]]) {
    const labels = (rows: string[]) => parseReceipt([...above, ...rows]).lines.map((l) => l.label);
    assert.deepEqual(
      labels(items),
      RECEIPT.lines.map(({ label }) => label),
    );
    assert.equal(labels(weighed)[0], "POMMES VRAC");
  }
  // One that isn't recognised isn't taken for the address.
  const unclear = ROWS.with(4, "LESSIVE X         8,00 EUR");
  assert.throws(() => parseReceipt(unclear), /total des lignes/);
});

test("what isn't understood is refused", () => {
  const wrongPrice = ROWS.map((row) => row.replace("8,00 EUR A", "8,10 EUR A"));
  assert.throws(() => parseReceipt(wrongPrice), /payé 11.25/);
  assert.throws(() => parseReceipt(ROWS.toSpliced(5, 0, "???")), /non compris : \?\?\?/);
  assert.throws(() => parseReceipt(["autre chose"]), /disposition inconnue/);
});
