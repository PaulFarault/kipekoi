import assert from "node:assert/strict";
import test from "node:test";
import { divide } from "../src/domain/division.ts";
import type { Receipt } from "../src/domain/receipt.ts";
import { redact } from "../src/domain/redaction.ts";
import { choiceOf, ME, RECEIPT, ROWS, stateWith } from "./example.ts";

const redactionOf = (receipt: Receipt) =>
  redact(receipt, divide(receipt, choiceOf(), stateWith()).people, ME);
const withRow = (index: number, text: string): Receipt => ({
  ...RECEIPT,
  rows: RECEIPT.rows.with(index, text),
});

test("personal details, totals and what isn't shared are covered, and nothing else", () => {
  const redaction = redactionOf(RECEIPT);
  const visible = ROWS.map((text, i) => {
    const span = redaction.get(i);
    if (span === null) return "";
    if (!span) return text;
    return `${text.slice(0, span[0])}#${text.slice(span[1])}`.replace(/\s+/g, " ");
  });
  // biome-ignore format: one line per part of the receipt
  assert.deepEqual(visible.filter(Boolean), [
    ...ROWS.slice(0, 5),
    "# 10E=1Vignette", "MONTANT DU #", "Nombre d'articles vendus= #", "A RENDRE #",
    "RECAPITULATIF TVA", "A 20,00% #", "B 5,50% #", "TOTAL TVA #",
    "CARTE DE FIDELITE #", "MES AVANTAGES CARTE", "LESSIVE X   0,10", "TOTAL AVANTAGES CARTE CUMULES #", "NOUVEAU SOLDE #",
    "MERCI", ...ROWS.slice(-3),
  ]);
});

test("the width of a covered amount doesn't tell how large it is", () => {
  const row = ROWS.findIndex((text) => text.startsWith("MONTANT DU"));
  for (const text of ["MONTANT DU       1,25 EUR", "MONTANT DU     111,25 EUR"]) {
    const [start, end] = redactionOf(withRow(row, text)).get(row) ?? [0, 0];
    assert.equal(end - start, 10);
  }
});

test("no picture rather than one which tells too much", () => {
  const thanks = ROWS.indexOf("MERCI");
  const check = (index: number, text: string, error: RegExp) =>
    assert.throws(() => redactionOf(withRow(index, text)), error);
  check(thanks, "MERCI POUR LA BIERE", /article personnel/);
  check(thanks, "NUMERO 999888", /carte de fidélité/);
  check(thanks, "MES AVANTAGES CARTE", /pas de fin/);
});
