import type { AppState } from "./app-state.ts";
import { isReady } from "./app-state.ts";
import { type Choice, STATUSES } from "./choice.ts";
import { costOf } from "./follow-up.ts";
import { matchMembers, withTricount } from "./membership.ts";
import { type Name, setOf } from "./people.ts";
import { habitsFrom, withoutNeedless } from "./products/habits.ts";
import type { Products } from "./products/product.ts";
import type { Rule } from "./products/rules.ts";
import { usualRules } from "./products/usual-rules.ts";
import type { Receipt } from "./receipt.ts";

const FORMAT = "kipekoi-choices";
const VERSION = 1;

/**
 * The file of the choices. Without the Tricount: its link is a secret. Nor the receipts, which
 * have the loyalty card and all that was bought: only their totals and costs.
 */
export interface ExportedChoices {
  format: typeof FORMAT;
  version: typeof VERSION;
  me: Name;
  others: Name[];
  /** Not in the files of the first versions. */
  rules?: Rule[];
  /** Instead of the rules, in those that followed. */
  sharedCategories?: string[];
  products: Products;
  choices: Choice[];
}

export const exportChoices = (state: AppState, receipts: Receipt[]): ExportedChoices => ({
  format: FORMAT,
  version: VERSION,
  me: state.me,
  others: state.others,
  rules: state.rules,
  products: state.products,
  choices: withAmounts(state, receipts),
});

/** The choices, with what the list shows of their receipts: as they came if these aren't here. */
function withAmounts(state: AppState, receipts: Receipt[]): Choice[] {
  const byId = new Map(receipts.map((receipt) => [receipt.id, receipt]));
  return [...state.choices.values()].map((choice) => {
    const receipt = byId.get(choice.id);
    if (!receipt) return choice;
    const { cost: _, ...rest } = choice;
    const cost = costOf(receipt, choice, state);
    return { ...rest, total: receipt.total, ...(cost !== null && { cost }) };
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
  const hasRules = Boolean(file.rules ?? file.sharedCategories);
  const { rules, products } = hasRules ? habitsFrom(file) : { ...file, rules: state.rules };
  const habits = withoutNeedless({ rules, products: { ...state.products, ...products } });
  const { me, others } = imported;
  return {
    state: { ...state, me, others, ...habits, choices },
    added: file.choices.length - kept,
    kept,
  };
}

/** The choices of a file instead of those here. The Tricount stays, and so do its expenses. */
export function replaceChoices(state: AppState, content: unknown, receipts: Receipt[]) {
  const imported = importChoices(
    { ...state, rules: usualRules(), products: {}, choices: new Map() },
    content,
  );
  const choices = withAmounts(imported.state, receipts);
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
  const before = { ...state, me: file.me, others: file.others, choices, tricount: null };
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
  isObject(x) &&
  isOptional(isOneOf(["everyone", "payer", "ask"]))(x.split) &&
  isOptional(isName)(x.title);
const isRule: Check = (x) =>
  isObject(x) &&
  isName(x.id) &&
  isName(x.name) &&
  isListOf(isName)(x.words) &&
  isOneOf(["everyone", "payer", "ask"])(x.share);
const isChoice: Check = (x) =>
  isObject(x) &&
  isName(x.id) &&
  isOneOf(STATUSES)(x.status) &&
  typeof x.note === "string" &&
  isByPosition(isPeople)(x.decided) &&
  isOptional(isByPosition(isWay))(x.ways) &&
  isOptional(isRecordOf(isCount))(x.whole) &&
  isOptional(isCount)(x.total) &&
  isOptional(Number.isSafeInteger)(x.cost) &&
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
  check(isOptional(isListOf(isRule))(file.rules), "groupes");
  check(isOptional(isListOf(isName))(file.sharedCategories), "catégories");
  check(isRecordOf(isProduct)(file.products), "produits");
  check(isListOf(isChoice)(file.choices), "choix");
  return file;
}
