import assert from "node:assert/strict";
import { test } from "node:test";
import { additionTo } from "../src/domain/products/addition.ts";
import { catalogOf, salesOf } from "../src/domain/products/catalog.ts";
import {
  type Habits,
  habitsFrom,
  usualShare,
  withoutRule,
  withRule,
  withUsualRules,
} from "../src/domain/products/habits.ts";
import { type Products, productOf, withProduct } from "../src/domain/products/product.ts";
import { mainWord, readableName } from "../src/domain/products/readable-name.ts";
import { type Rule, ruleFor, tokensOf, wordsOf } from "../src/domain/products/rules.ts";
import { USUALLY_SHARED, usualRules } from "../src/domain/products/usual-rules.ts";
import { isItem } from "../src/domain/receipt.ts";
import { PRODUCTS, RECEIPT } from "./example.ts";

const habitsOf = (products: Products, rules = usualRules()): Habits => ({ products, rules });
const rule = (name: string, words: string, share: Rule["share"] = "everyone"): Rule => ({
  id: name,
  name,
  words: wordsOf(words),
  share,
});

test("short words are found whole, the others from their start, whatever the accents", () => {
  const isFound = (label: string, words: string) => ruleFor(label, [rule("x", words)]) !== null;
  assert.ok(isFound("LOTUS PH JUST1 AQUAT", "ph"));
  assert.ok(!isFound("PHILIPS LAMES", "ph"));
  assert.ok(isFound("LABELL MOUCH.ET.CLAS", "mouch"));
  assert.ok(isFound("TOMATES PELEES", "Tomate"));
  assert.ok(!isFound("AUTOMATE", "tomate"));
  assert.ok(isFound("CÔTELETTES D'AGNEAU", "cotelette"));
  assert.ok(isFound("10 OEUFS BIO", "œuf"));
  // All the words, in any order.
  assert.ok(isFound("APTA ET BLANC MAXI", "blanc et"));
  assert.ok(!isFound("VIN BLANC", "et blanc"));
  assert.ok(!isFound("VIN", ""));
});

test("what is typed becomes words", () => {
  assert.deepEqual(wordsOf(" Lessive, LESS ;less\nÉponge  verte,, ."), [
    "lessive",
    "less",
    "eponge verte",
  ]);
  assert.deepEqual(tokensOf("M&M'S LAV.MAIN"), ["m&m", "s", "lav", "main"]);
});

test("what comes first in a name wins, then the longest words, then the first rule", () => {
  const rules = [
    rule("Jus", "jus"),
    rule("Fruits", "orange, pomme", "payer"),
    rule("Légumes", "pomme terre", "payer"),
  ];
  assert.equal(ruleFor("JUS ORANGE", rules)?.name, "Jus");
  assert.equal(ruleFor("ORANGE A JUS", rules)?.name, "Fruits");
  assert.equal(ruleFor("POMME DE TERRE", rules)?.name, "Légumes");
  const after = withRule(habitsOf({}, rules), rule("La mienne", "jus", "ask"));
  assert.equal(ruleFor("JUS ORANGE", after.rules)?.name, "La mienne");
});

test("the last word of a long name may be cut", () => {
  const rules = [rule("Canard", "canard")];
  assert.ok(ruleFor("PRUNIER MOUSSE CANAR", rules));
  assert.equal(ruleFor("MOUSSE CANAR", rules), null); // not long enough to be cut
  assert.equal(ruleFor("PRUNIER CANAR MOUSSE", rules), null);
});

test("the first rules know common products of any store", () => {
  const names = {
    "JUS D'ORANGE 1L": "Boissons",
    "PIZZA JAMBON FROMAGE": "Plats préparés",
    "YAOURT FRAISE X4": "Yaourts et desserts",
    "SACS POUBELLE 30L": "Cuisine et sacs",
    "GEL DOUCHE COCO": "Hygiène",
    "COUCHES TAILLE 4": "Bébé",
    "LITIERE CHAT 5L": "Animaux",
    "CHATEAU MARGAUX": "Alcool",
    "POMMES DE TERRE 2KG": "Légumes",
    "POMMES GOLDEN": "Fruits",
    "PAIN AU CHOCOLAT": "Pain",
    "CHOCOLAT AU LAIT": "Chocolat et bonbons",
    "FILET DE POULET": "Viande",
    "FROMAGE BLANC 0%": "Yaourts et desserts",
    "CREME FRAICHE": "Crème",
    "CREME DESSERT VANILLE": "Yaourts et desserts",
    "LESSIVE LIQUIDE": "Lessive",
    "LIQUIDE VAISSELLE": "Vaisselle",
    "SAUCE TOMATE BASILIC": "Sauces pour pâtes",
    "EAU MINERALE 6X1,5L": "Eau",
    "THE VERT MENTHE": "Thé et infusions",
    "MENTHE FRAICHE": "Herbes aromatiques",
    ECHALOTES: "Ail, oignons et échalotes",
    "HUILE D'OLIVE": "Huile, farine et sucre",
    "EAU DE JAVEL 2L": "Ménage",
    "SAVON NOIR": "Ménage",
    "ESSUIE TOUT X6": "Essuie-tout",
    "CAFE DOS SOUPLE X36": "Café",
    "FLEUR DE SEL": "Sel, poivre et épices",
    "NOIX DE ST JACQUES": "Poisson",
    "NOIX DE MUSCADE": "Sel, poivre et épices",
    "FRUITS SECS": "Apéritif et fruits secs",
    "NOIX DE CAJOU": "Apéritif et fruits secs",
    "POMMES DAUPHINE": "Légumes",
    "TARTE AUX POMMES": "Biscuits et gâteaux",
    "SALADE DE FRUITS": "Fruits",
    "COEUR DE LAITUE": "Légumes",
    "CREME SOLAIRE": "Hygiène",
    "CREME DE MARRONS": "Petit déjeuner",
    "STEAK VEGETAL": "Végétal",
    "SAUCE SOJA": "Sauces et condiments",
  };
  const rules = usualRules();
  const found = Object.keys(names).map((label) => [label, ruleFor(label, rules)?.name]);
  assert.deepEqual(Object.fromEntries(found), names);
});

test("the first rules can be taken again, without changing who a product is for", () => {
  const mine = { ...rule("Zzz", "zzz"), id: crypto.randomUUID() };
  const old = rule("Lessive", "vieux mot", "payer");
  const habits = habitsOf({ "ZZZ A": { title: "Zed" } }, [mine, old, rule("Ancien", "yyy")]);
  const after = withUsualRules(habits, ["ZZZ A", "VIEUX MOT", "LESSIVE X", "PAIN"]);
  assert.equal(after.rules[0], mine);
  assert.equal(after.rules.find(({ id }) => id === "Lessive")?.share, "payer");
  assert.ok(!after.rules.some(({ id }) => id === "Ancien"));
  assert.deepEqual(after.products, { "ZZZ A": { title: "Zed" }, "VIEUX MOT": { split: "payer" } });
});

test("the first rules share what is for the whole home, and ask for the rest", () => {
  const habits = habitsFrom({});
  assert.equal(usualShare("LOTUS PH JUST1 AQUAT", habits), "everyone");
  assert.equal(usualShare("CÔTELETTES D'AGNEAU", habits), "payer");
  assert.equal(usualShare("QUELQUE CHOSE", habits), "ask");
  const names = habits.rules.map(({ name }) => name);
  for (const name of USUALLY_SHARED) assert.ok(names.includes(name));
  // Written as they are understood.
  for (const { words } of habits.rules) assert.deepEqual(wordsOf(words.join(",")), words);
});

test("what was chosen before there were rules is kept", () => {
  const products: Products = {
    "LESSIVE X": { split: "payer" },
    "COMTE A": { split: "everyone", title: "Comté" },
    "COMTE B": { split: "payer" },
    ZZZ: { split: "ask" },
  };
  const habits = habitsFrom({ products, sharedCategories: ["Fromage"] });
  assert.deepEqual(habits.products, {
    "COMTE A": { title: "Comté" },
    "COMTE B": { split: "payer" },
  });
  for (const [label, { split }] of Object.entries(products))
    assert.equal(usualShare(label, habits), split);
  // Once saved with rules, nothing else is read.
  assert.deepEqual(habitsFrom({ ...habits, sharedCategories: [] }), habits);
});

test("what is chosen for a product wins over the rules", () => {
  const label = "LESSIVE X";
  const products = withProduct(habitsOf({}), label, { share: "payer" });
  assert.deepEqual(products, { [label]: { split: "payer" } });
  assert.equal(usualShare(label, habitsOf(products)), "payer");
  // As the rules again: follows them from now on.
  assert.deepEqual(withProduct(habitsOf(products), label, { share: "everyone" }), {});
  // Only renamed: still follows them.
  const named = withProduct(habitsOf({}), label, { name: "Poudre" });
  assert.deepEqual(named, { [label]: { title: "Poudre" } });
  assert.equal(usualShare(label, habitsOf(named, [])), "ask");
});

test("a rule is added, changed and removed, and what was chosen for products stays", () => {
  const products: Products = { "ZZZ A": { split: "everyone" } };
  const mine = rule("Zzz", "zzz");
  const added = withRule(habitsOf(products, []), mine);
  assert.deepEqual(added, { rules: [mine], products });
  assert.equal(productOf("ZZZ A", added).isChosen, false); // it tells the same
  const changed = withRule(added, { ...mine, share: "payer" });
  assert.equal(changed.rules.length, 1);
  assert.deepEqual(
    ["ZZZ A", "ZZZ B"].map((label) => productOf(label, changed)).map((p) => [p.share, p.isChosen]),
    [
      ["everyone", true],
      ["payer", false],
    ],
  );
  assert.equal(usualShare("ZZZ B", withoutRule(changed, mine)), "ask");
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

test("the word that tells what a product is, for a group", () => {
  const words = {
    "PAT FROM BLC 3% 500G": "from",
    "6X33CL TONIC": "tonic",
    "CÔTELETTES D'AGNEAU": "cotelettes",
    "12 %": "",
  };
  for (const [label, word] of Object.entries(words)) assert.equal(mainWord(label), word);
});

test("a product can be changed, and be as guessed again", () => {
  const label = "NOUVEAU TRUC";
  const named = withProduct(habitsOf({}), label, { name: " Truc " });
  assert.deepEqual(named, { [label]: { title: "Truc" } });
  const shared = withProduct(habitsOf(named), label, { share: "everyone" });
  assert.deepEqual(shared, { [label]: { split: "everyone", title: "Truc" } });
  // The usual name isn't written, so that it may still improve.
  for (const name of ["", "Nouveau truc"]) {
    assert.deepEqual(withProduct(habitsOf(shared), label, { name }), {
      [label]: { split: "everyone" },
    });
  }
  assert.deepEqual(productOf(label, habitsOf(shared)), {
    label,
    name: "Truc",
    share: "everyone",
    rule: null,
    isChosen: true,
  });
  const asked = withProduct(habitsOf(shared), label, { name: "", share: "ask" });
  assert.deepEqual(asked, {}); // as at first: nothing is kept
});

test("the products are listed with what is known of them, the most bought first", () => {
  const beers = RECEIPT.lines.filter(isItem).filter(({ label }) => label === "BIERE");
  const older = {
    ...RECEIPT,
    when: "2026-01-01T00:00:00",
    lines: beers.map((beer) => ({ ...beer, unitPrice: 1 })),
  };
  const habits = habitsOf({ ...PRODUCTS, "ZZZ INCONNU": { title: "Inconnu" } });
  const products = catalogOf(habits, salesOf([RECEIPT, older]));
  const [beer] = products;
  assert.deepEqual([beer.label, beer.name, beer.receiptCount], ["BIERE", "Bière", 2]);
  assert.deepEqual([beer.last?.item.unitPrice, beer.last?.when], [150, RECEIPT.when]);
  const unknown = products.find(({ label }) => label === "ZZZ INCONNU");
  assert.deepEqual([unknown?.share, unknown?.receiptCount, unknown?.last], ["ask", 0, null]);
  assert.equal(products.find(({ label }) => label === "LESSIVE X")?.rule?.name, "Lessive");
});

test("a product put in a group follows it, with those alike", () => {
  const fish = rule("Poisson", "thon", "payer");
  const label = "ITM ZORG BIO";
  const habits = habitsOf({ [label]: { split: "everyone", title: "Zorg" } }, [fish]);
  const labels = [label, "ZORG FUME", "THON ZORG", "PAIN"];
  const { words, followers, habits: after } = additionTo(habits, label, fish, labels);
  assert.deepEqual([words, followers], ["zorg", ["ZORG FUME"]]);
  assert.deepEqual(after.rules, [{ ...fish, words: ["thon", "zorg"] }]);
  assert.deepEqual(after.products, { [label]: { title: "Zorg" } });
});

test("only the words it takes are kept, and no product leaves another group", () => {
  const drinks = rule("Boissons", "jus");
  const mine = rule("À moi", "");
  const wordsFor = (label: string, ...others: string[]) =>
    additionTo(habitsOf({}, [drinks, mine]), label, mine, [label, ...others]).words;
  assert.equal(wordsFor("TOURAINE BLANC BIO L"), "touraine");
  assert.equal(wordsFor("JUS PAMPL. RO"), "jus pampl");
  assert.equal(wordsFor("JUS PAMPL ROSE", "JUS PAMPL JAUNE"), "jus pampl rose");
  assert.equal(wordsFor("JUS 12"), "jus 12");
});
