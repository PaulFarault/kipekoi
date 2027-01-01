import type { AppState, Member, ReadyState } from "../src/domain/app-state.ts";
import type { Choice } from "../src/domain/choice.ts";
import { parseReceipt } from "../src/domain/parse-receipt.ts";
import type { Products } from "../src/domain/products/product.ts";

/** The rows of a made-up receipt: 4 lines, 11.25 EUR. */
// biome-ignore format: one line per part of the receipt
export const ROWS = [
  "MAGASIN", "1 RUE DU TEST", "TEL: 01.00.00.00.00", "SIRET      123",
  "LESSIVE X         8,00 EUR A",
  "POMMES VRAC", "0,500 kg X  2,00EURO/kg    1,00 EUR B",
  "BIERE", "2 X  1,50 EUR     3,00 EUR A",
  "2EME A -50% BIERE    -0,75",
  "2   10E=1Vignette",
  "MONTANT DU      11,25 EUR", "CARTE CB   11,25 EUR", "Nombre d'articles vendus= 4", "A RENDRE   0,00 EUR",
  "RECAPITULATIF TVA", "A  20,00%   8,54   1,71   10,25", "B 5,50%   0,95   0,05   1,00", "TOTAL TVA 9,49   1,76   11,25",
  "CARTE DE FIDELITE   999888", "MES AVANTAGES CARTE", "BIERE    0,30", "LESSIVE X   0,10",
  "TOTAL AVANTAGES CARTE CUMULES   0,40", "NOUVEAU SOLDE   5,00", "MERCI",
  "10:20:30    5/12/2026", "M10   C002   O0001   T0007", "202612051020300007002000010",
];
export const RECEIPT = parseReceipt(ROWS);

export const ME = "Ana";
export const ALL = ["Ana", "Bob", "Cid"];
/** Only the washing powder is shared. */
export const PRODUCTS: Products = {
  "LESSIVE X": { split: "everyone" },
  "POMMES VRAC": { split: "payer" },
  BIERE: { split: "payer", title: "Bière" },
};
export const MEMBERS: Member[] = [
  { uuid: "1", name: "Ana" },
  { uuid: "2", name: "Bob" },
  { uuid: "3", name: "Cid" },
];

export const EMPTY: AppState = {
  me: "",
  others: [],
  rules: [],
  products: {},
  choices: new Map(),
  tricount: null,
};

export const choiceOf = (values: Partial<Choice> = {}): Choice => ({
  id: RECEIPT.id,
  status: "review",
  note: "",
  decided: {},
  ...values,
});

/** Without a Tricount. */
export const stateWith = (...choices: Choice[]): AppState => ({
  me: ME,
  others: ["Bob", "Cid"],
  rules: [],
  products: PRODUCTS,
  choices: new Map(choices.map((choice) => [choice.id, choice])),
  tricount: null,
});

export const readyWith = (...choices: Choice[]): ReadyState => ({
  ...stateWith(...choices),
  tricount: {
    link: "x",
    title: "Coloc",
    known: MEMBERS,
    members: { Ana: "1", Bob: "2", Cid: "3" },
  },
});

/** As it is once written in a file and read again. */
export const throughFile = <T>(value: T): T => JSON.parse(JSON.stringify(value));
