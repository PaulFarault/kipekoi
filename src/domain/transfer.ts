import type { AppState } from "./app-state.ts";
import { isReady } from "./app-state.ts";
import { type Choice, STATUSES } from "./choice.ts";
import { matchMembers, withTricount } from "./membership.ts";
import type { Cents } from "./money.ts";
import { type Name, setOf } from "./people.ts";
import type { Products } from "./products/product.ts";
import type { Receipt } from "./receipt.ts";

const FORMAT = "kipekoi-choices";
const VERSION = 1;

/**
 * The file of the choices. Without the Tricount: its link is a secret. Nor the receipts, which
 * have the loyalty card and all that was bought: only their totals.
 */
export interface ExportedChoices {
  format: typeof FORMAT;
  version: typeof VERSION;
  me: Name;
  others: Name[];
  products: Products;
  choices: Choice[];
}

export const exportChoices = (
  { me, others, products, choices }: AppState,
  receipts: Receipt[],
): ExportedChoices => ({
  format: FORMAT,
  version: VERSION,
  me,
  others,
  products,
  choices: withTotals([...choices.values()], receipts),
});

function withTotals(choices: Choice[], receipts: Receipt[]): Choice[] {
  const totals = new Map<string, Cents>(receipts.map(({ id, total }) => [id, total]));
  return choices.map((choice) => {
    const total = totals.get(choice.id) ?? choice.total;
    return total === undefined ? choice : { ...choice, total };
  });
}

/**
 * Adds the choices of a file. They win over those here, except on receipts already confirmed:
 * `kept` tells how many.
 */
export function importChoices(state: AppState, content: unknown) {
  const file = checkedFile(content);
  const imported = isReady(state) ? inTricount(file, state) : fromScratch(file, state);
  const choices = new Map(state.choices);
  let kept = 0;
  for (const choice of imported.choices) {
    const here = choices.get(choice.id);
    if (here && here.status !== "review") kept++;
    else choices.set(choice.id, choice);
  }
  const products = { ...state.products, ...file.products };
  const { me, others } = imported;
  return {
    state: { ...state, me, others, products, choices },
    added: file.choices.length - kept,
    kept,
  };
}

/** The choices of a file instead of those here. The Tricount stays, and so do its expenses. */
export function replaceChoices(state: AppState, content: unknown, receipts: Receipt[]) {
  const imported = importChoices({ ...state, products: {}, choices: new Map() }, content);
  const choices = withTotals([...imported.state.choices.values()], receipts);
  return {
    ...imported,
    state: { ...imported.state, choices: new Map(choices.map((choice) => [choice.id, choice])) },
  };
}

/** The people of the file are those of the Tricount, maybe written differently. */
function inTricount(file: ExportedChoices, state: AppState & { tricount: object }) {
  const { me, others, tricount } = state;
  if (!tricount) throw new Error("aucun Tricount");
  const uuid = tricount.members[me];
  const owner = matchMembers([file.me], tricount.known)[file.me];
  if (owner && owner !== uuid) throw notRecognised(`choix de ${file.me}, pas de ${me}`);
  const choices = new Map(file.choices.map((choice) => [choice.id, choice]));
  const before = { me: file.me, others: file.others, products: {}, choices, tricount: null };
  return { me, others, choices: [...withTricount(before, tricount, uuid).choices.values()] };
}

function fromScratch(file: ExportedChoices, { me }: AppState) {
  if (me && me !== file.me) throw notRecognised(`choix de ${file.me}, pas de ${me}`);
  return file;
}

const notRecognised = (what: string) => new Error(`fichier non reconnu (${what})`);

// --- What a file must be, as it may have been changed by hand

type Check = (value: unknown) => boolean;
const isObject = (x: unknown): x is Record<string, unknown> =>
  typeof x === "object" && x !== null && !Array.isArray(x);
const isName: Check = (x) => typeof x === "string" && x.trim() !== "";
const isCount: Check = (x) => Number.isSafeInteger(x) && Number(x) >= 0;
const isListOf =
  (check: Check): Check =>
  (x) =>
    Array.isArray(x) && x.every(check);
const isRecordOf =
  (check: Check, isKey: Check = isName): Check =>
  (x) =>
    isObject(x) && Object.entries(x).every(([key, value]) => isKey(key) && check(value));
const isOptional =
  (check: Check): Check =>
  (x) =>
    x === undefined || check(x);
const isOneOf =
  (values: string[]): Check =>
  (x) =>
    values.includes(String(x));
const isLike =
  (pattern: RegExp): Check =>
  (x) =>
    typeof x === "string" && pattern.test(x);

const isByPosition = (check: Check): Check => isRecordOf(check, isLike(/^\d+$/));
const isPeople: Check = (x) => isListOf(isName)(x) && (x as unknown[]).length > 0;
const isWay: Check = (x) =>
  isObject(x) && isOneOf(["parts", "amounts"])(x.mode) && isRecordOf(isCount)(x.values);
const isProduct: Check = (x) =>
  isObject(x) && isOneOf(["everyone", "payer", "ask"])(x.split) && isOptional(isName)(x.title);
const isChoice: Check = (x) =>
  isObject(x) &&
  isName(x.id) &&
  isOneOf(STATUSES)(x.status) &&
  typeof x.note === "string" &&
  isByPosition(isPeople)(x.decided) &&
  isOptional(isByPosition(isWay))(x.ways) &&
  isOptional(isRecordOf(isCount))(x.whole) &&
  isOptional(isCount)(x.total) &&
  isOptional(isName)(x.payer) &&
  isOptional(isName)(x.category) &&
  isOptional(isLike(/^\d{4}-\d\d-\d\d$/))(x.date) &&
  (x.final === undefined ? x.status !== "confirmed" : isByPosition(isPeople)(x.final));

function checkedFile(content: unknown): ExportedChoices {
  const check = (isRight: boolean, what: string) => {
    if (!isRight) throw notRecognised(what);
  };
  if (!isObject(content)) throw notRecognised("format");
  check(content.format === FORMAT, "format");
  check(content.version === VERSION, "version");
  check(isName(content.me) && isListOf(isName)(content.others), "personnes");
  const file = content as unknown as ExportedChoices; // the rest is checked below
  const everyone = [file.me, ...file.others];
  check(setOf(everyone).length === everyone.length, "personnes en double");
  check(isRecordOf(isProduct)(file.products), "produits");
  check(isListOf(isChoice)(file.choices), "choix");
  return file;
}
