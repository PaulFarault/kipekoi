import assert from "node:assert/strict";
import test from "node:test";
import { catalogOf } from "../src/domain/products/catalog.ts";
import { guessProduct } from "../src/domain/products/guess.ts";
import { productOf, withoutProduct, withProduct } from "../src/domain/products/product.ts";
import { readableName } from "../src/domain/products/readable-name.ts";
import { isItem } from "../src/domain/receipt.ts";
import { PRODUCTS, RECEIPT } from "./example.ts";

test("unknown products are guessed, accents included", () => {
  assert.equal(guessProduct("LOTUS PH JUST1 AQUAT").share, "everyone");
  assert.equal(guessProduct("CÔTELETTES D'AGNEAU").share, "payer");
  assert.equal(guessProduct("QUELQUE CHOSE").share, "ask");
});

test("categories come from the name, or else from the VAT", () => {
  assert.equal(guessProduct("PAT FROM BLC 3% 500G", "5,50").category, "Crèmerie");
  assert.equal(guessProduct("ZZZ", "5,50").category, "Autre alimentation");
  assert.equal(guessProduct("ZZZ", "20,00").category, "Non alimentaire");
});

test("names are readable: abbreviations, accents, brands, units, and words that were cut", () => {
  const names = {
    "ELICOIDALI N 49 - 50": "Pâtes elicoidali n 49",
    "PAT FROM BLC 3% 500G": "Fromage blanc 3% 500 g (Pâturages)",
    "CÔTELETTES D'AGNEAU": "Côtelettes d'agneau",
    "MICELI FLT ANCHOIS A": "Filets d'anchois (Miceli)",
    "LOOK TONIC 6X33CL": "Tonic 6 x 33 cl (Look)",
    "FE GRATIN DE COURGET": "Gratin de courgette",
    "EMINCE DE BOEUF AU P": "Émincé de bœuf",
    "PAT YRT BIO CITRON 4": "Yaourt bio citron (Pâturages)",
    "NOUVEAU TRUC": "Nouveau truc",
    "*": "*",
    ITM: "Itm",
  };
  for (const [label, name] of Object.entries(names)) assert.equal(readableName(label), name);
});

test("a product can be changed, and be as guessed again", () => {
  const label = "NOUVEAU TRUC";
  const named = withProduct({}, label, { name: " Truc " });
  assert.deepEqual(named, { [label]: { split: "ask", title: "Truc" } });
  const shared = withProduct(named, label, { share: "everyone" });
  assert.deepEqual(shared, { [label]: { split: "everyone", title: "Truc" } });
  // The usual name isn't written, so that it may still improve.
  for (const name of ["", "Nouveau truc"]) {
    assert.deepEqual(withProduct(shared, label, { name }), { [label]: { split: "everyone" } });
  }
  assert.equal(productOf(label, shared).isChanged, true);
  assert.equal(productOf(label, withoutProduct(shared, label)).isChanged, false);
});

test("the products are listed by category, with what is known of them", () => {
  const beers = RECEIPT.lines.filter(isItem).filter(({ label }) => label === "BIERE");
  const older = {
    ...RECEIPT,
    when: "2026-01-01T00:00:00",
    lines: beers.map((beer) => ({ ...beer, unitPrice: 1 })),
  };
  const products = { ...PRODUCTS, "ZZZ INCONNU": { split: "ask" as const } };
  const sections = catalogOf(products, [RECEIPT, older]);
  assert.deepEqual(
    sections.slice(-2).map(({ category }) => category),
    ["Autre alimentation", "Non alimentaire"],
  );
  const all = new Map(sections.flatMap((s) => s.products).map((p) => [p.label, p]));
  assert.deepEqual([...all.keys()].sort(), ["BIERE", "LESSIVE X", "POMMES VRAC", "ZZZ INCONNU"]);
  const beer = all.get("BIERE");
  assert.deepEqual(
    [beer?.name, beer?.share, beer?.isChanged, beer?.receiptCount],
    ["Bière", "payer", true, 2],
  );
  assert.deepEqual([beer?.last?.item.unitPrice, beer?.last?.when], [150, RECEIPT.when]);
  const powder = all.get("LESSIVE X");
  assert.deepEqual([powder?.category, powder?.isChanged], ["Lessive", false]);
  const unknown = all.get("ZZZ INCONNU");
  assert.deepEqual([unknown?.isChanged, unknown?.receiptCount, unknown?.last], [false, 0, null]);
});
