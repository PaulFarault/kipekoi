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

test("what isn't understood is refused", () => {
  const wrongPrice = ROWS.map((row) => row.replace("8,00 EUR A", "8,10 EUR A"));
  assert.throws(() => parseReceipt(wrongPrice), /payé 11.25/);
  assert.throws(() => parseReceipt(ROWS.with(3, "???")), /non compris : \?\?\?/);
  assert.throws(() => parseReceipt(["autre chose"]), /disposition inconnue/);
});
