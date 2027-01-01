import { type Cents, sum } from "./money.ts";
import { type ItemLine, isItem, type Line, type Receipt } from "./receipt.ts";

const AMOUNT = String.raw`(-?\d+,\d\d)`;
const ITEM = new RegExp(`^(\\S.*?) ${AMOUNT} EUR ([A-Z])$`);
const QUANTITY = new RegExp(`^(\\d+) X ${AMOUNT} EUR ${AMOUNT} EUR ([A-Z])$`);
const WEIGHT = new RegExp(`^(\\d+,\\d+) kg X ${AMOUNT} ?EURO/kg ${AMOUNT} EUR ([A-Z])$`);
const DISCOUNT = /^(\S.*?) (-\d+,\d\d)$/;
const DUE = new RegExp(`^MONTANT DU ${AMOUNT} EUR$`);
const PAYMENT = new RegExp(`^(\\S.*?) ${AMOUNT} EUR$`);
const VAT = new RegExp(`^([A-Z]) (\\d+,\\d+)% ${AMOUNT} ${AMOUNT} ${AMOUNT}$`);
const COUNT = /^Nombre d'articles vendus= ?(\d+)$/;
const CHANGE = new RegExp(`^A RENDRE ${AMOUNT} EUR$`);
const WHEN = /^(\d\d:\d\d:\d\d) (\d{1,2})\/(\d\d)\/(\d{4})$/;
const STORE = /^M(\d+) C(\d+) O\d+ T(\d+)$/; // store, till, operator, ticket
const LOYALTY_CARD = /^CARTE (?:DE )?FIDELITE (\d+)$/;

/** Rows without effect on the total: loyalty stamps, taxes already in the price. */
export const WITHOUT_EFFECT = /^(\d+ (10E=|Total |Vignette)|Dont .*(ECO-PART|TAXE))/;

/** The text of a row, with single spaces. */
export const singleSpaced = (row: string): string => row.replace(/\s+/g, " ").trim();

const centsOf = (text: string): Cents => Number(text.replace(",", ""));
const decimalOf = (text: string): number => Number(text.replace(",", "."));
const printed = (cents: Cents): string => (cents / 100).toFixed(2);

/**
 * Reads a receipt from the text of its rows. It is checked against its own printed figures:
 * throws, with everything that doesn't match, rather than returning something doubtful.
 */
export function parseReceipt(texts: string[]): Receipt {
  const rows = texts.map(singleSpaced);
  const start = startOfLines(rows);
  const end = rows.findIndex((row) => COUNT.test(row));
  if (start < 0 || end < start) throw new Error("disposition inconnue");

  const { lines, paid, vatCodes, problems } = readLines(rows, start, end);
  const { count, change, vat, when, store, card } = readFooter(rows.slice(end));

  const items = lines.filter(isItem);
  for (const item of items) {
    const code = vatCodes.get(item) ?? "";
    item.vat = vat.get(code)?.rate ?? "";
    if (!item.vat) problems.push(`code de TVA inconnu : ${code}`);
    if (Math.abs(item.quantity * item.unitPrice - item.amount) > 1.0001) {
      problems.push(`prix incohérent : ${item.label}`);
    }
  }
  const total = sum(lines.map((line) => line.amount));
  const taxed = sum([...vat.values()].map(({ amount }) => amount));
  const articles = sum(items.map(({ unit, quantity }) => (unit === "piece" ? quantity : 1)));
  if (paid - change !== total) {
    problems.push(`total des lignes ${printed(total)}, payé ${printed(paid - change)}`);
  }
  if (taxed !== total) {
    problems.push(`total des lignes ${printed(total)}, tableau de TVA ${printed(taxed)}`);
  }
  if (articles !== count) problems.push(`${articles} articles trouvés, ${count} imprimés`);
  if (!when || !store) problems.push("date ou magasin introuvable");
  if (problems.length || !when || !store) throw new Error(problems.join(" ; "));

  const id = [when.replaceAll(/[-:]/g, "").replace("T", "-"), ...store].join("-");
  return { id, when, total, lines, rows: texts, card };
}

/**
 * The first item, told by its price and VAT code: what is above depends on the store. An item
 * that would be missed there is noticed, as the totals wouldn't match. -1 if there is none.
 */
function startOfLines(rows: string[]): number {
  const first = rows.findIndex((row) => ITEM.test(row) || isMeasured(row));
  return first > 0 && isMeasured(rows[first]) ? first - 1 : first; // its name is on the row above
}

const isMeasured = (row: string): boolean => QUANTITY.test(row) || WEIGHT.test(row);

/** The items, discounts and payments, from the top to the number of articles. */
function readLines(rows: string[], start: number, end: number) {
  const lines: Line[] = [];
  const vatCodes = new Map<ItemLine, string>();
  const problems: string[] = [];
  let paid = 0;
  let isPaying = false;
  let pending: string | null = null; // a label printed alone, its quantity being on the next row

  const addItem = (
    fields: Pick<ItemLine, "label" | "quantity" | "unit" | "unitPrice" | "amount" | "rows">,
    vatCode: string,
  ) => {
    const item: ItemLine = { position: lines.length + 1, kind: "item", vat: "", ...fields };
    lines.push(item);
    vatCodes.set(item, vatCode);
  };

  for (let i = start; i < end; i++) {
    const row = rows[i];
    if (WITHOUT_EFFECT.test(row)) continue;

    const weight = row.match(WEIGHT);
    const measured = weight ?? row.match(QUANTITY);
    if (measured) {
      const [, quantity, unitPrice, amount, vatCode] = measured;
      if (pending === null) problems.push(`pas de nom pour : ${row}`);
      addItem(
        {
          label: pending ?? "?",
          quantity: decimalOf(quantity),
          unit: weight ? "kg" : "piece",
          unitPrice: centsOf(unitPrice),
          amount: centsOf(amount),
          rows: pending === null ? [i] : [i - 1, i],
        },
        vatCode,
      );
      pending = null;
      continue;
    }

    if (pending !== null) problems.push(`non compris : ${pending}`);
    pending = null;
    if (DUE.test(row)) {
      isPaying = true;
      continue;
    }
    const item = row.match(ITEM);
    const discount = row.match(DISCOUNT);
    const payment = isPaying ? row.match(PAYMENT) : null;
    if (item) {
      const [, label, price, vatCode] = item;
      const amount = centsOf(price);
      addItem({ label, quantity: 1, unit: "piece", unitPrice: amount, amount, rows: [i] }, vatCode);
    } else if (discount) {
      const [, label, amount] = discount;
      lines.push({
        position: lines.length + 1,
        kind: "discount",
        label,
        amount: centsOf(amount),
        rows: [i],
      });
    } else if (payment) {
      paid += centsOf(payment[2]);
    } else {
      pending = row;
    }
  }
  if (pending !== null) problems.push(`non compris : ${pending}`);
  return { lines, paid, vatCodes, problems };
}

/** What is printed from the number of articles on, to check the lines. */
function readFooter(rows: string[]) {
  const first = (pattern: RegExp) => {
    for (const row of rows) {
      const match = row.match(pattern);
      if (match) return match;
    }
    return null;
  };
  const vat = new Map<string, { rate: string; amount: Cents }>();
  for (const row of rows) {
    const match = row.match(VAT);
    if (match) vat.set(match[1], { rate: match[2], amount: centsOf(match[5]) });
  }
  const change = first(CHANGE);
  const when = first(WHEN);
  return {
    vat,
    count: Number(first(COUNT)?.[1]),
    change: change ? centsOf(change[1]) : 0,
    when: when && `${when[4]}-${when[3]}-${when[2].padStart(2, "0")}T${when[1]}`,
    store: first(STORE)?.slice(1),
    card: first(LOYALTY_CARD)?.[1] ?? null,
  };
}
