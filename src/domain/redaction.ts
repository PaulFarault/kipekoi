import { type Assignment, isShared } from "./assignment.ts";
import { singleSpaced, WITHOUT_EFFECT } from "./parse-receipt.ts";
import type { Name } from "./people.ts";
import type { Receipt } from "./receipt.ts";

/** From a character to another one, not included. */
export type Span = [start: number, end: number];

/** What to cover on each row concerned: some characters, or null for all of them. */
export type Redaction = Map<number, Span | null>;

const withoutSpaces = (text: string): string => text.replace(/\s/g, "");

/**
 * About the user rather than the groceries (compared without spaces): loyalty card and its
 * balances, visits left before an offer, vouchers, cash and change.
 */
const PERSONAL =
  /^(CARTE(DE)?FIDELITE\d|(ANCIEN|NOUVEAU)SOLDE|LE\d+\/\d+\/\d+ILVOUSRESTAIT|EUROSAUTILISER|TOTALAVANTAGESCARTE|.*encore\d+visite|TOTALELIGIBLETRD|ARENDRE|ESPECES|MONTANTUTILISE|BONMAGASIN)/;
/** What tells how much the whole receipt cost, and so the personal items. */
const TOTALS = /^(MONTANTDU|Nombred'articles|TOTALTVA|REMISESIMMEDIATES\d|[A-Z]\d+,\d+%)/;
/** Rows whose words are the same on all receipts: only the values, in brackets, are hidden. */
const VALUES = [
  /^CARTE (?:DE )?FIDELITE\s+(\d.*)$/d,
  /^(?:ANCIEN|NOUVEAU) SOLDE\s+(\S.*)$/d,
  /^LE \d+\/\d+\/\d+ IL VOUS RESTAIT\s+(\S.*)$/d,
  /^EUROS A UTILISER AVANT LE\s+(\S.*)$/d,
  /^TOTAL AVANTAGES CARTE CUMULES\s+(\S.*)$/d,
  /encore\s+(\d+)\s+visite/d,
  /^(?:TOTAL ELIGIBLE TRD|A RENDRE|ESPECES|MONTANT DU|MONTANT UTILISE)\s+(\S.*)$/d,
  /^Nombre d'articles vendus\s*=\s*(\d.*)$/d,
  /^REMISES IMMEDIATES\s+(\d.*)$/d,
  /^TOTAL TVA\s+(\S.*)$/d,
  /^[A-Z]\s+\d+,\d+%\s+(\S.*)$/d,
  /^(\d+)\s+(?:10E=|Total )/d,
];
const AMOUNT = /\d[.,]\d\d(?!\d*%)/;
const WIDEST_AMOUNT = "123,45 EUR".length;

/**
 * What to black out before sharing a receipt: the personal details of the user, the totals,
 * and everything about items that aren't (or not yet) shared. The bar code may stay: it only
 * has the date, the time and the numbers of the store, till and ticket, printed above it.
 * Throws if something would still be visible.
 */
export function redact(receipt: Receipt, people: Assignment, me: Name): Redaction {
  const shared = new Set<string>();
  const personal = new Set<string>();
  const hidden = new Set<number>();
  for (const { position, label, rows } of receipt.lines) {
    if (isShared(people[position], me)) {
      shared.add(withoutSpaces(label));
    } else {
      personal.add(withoutSpaces(label));
      for (const row of rows) hidden.add(row);
    }
  }
  for (const name of shared) personal.delete(name);

  const lineRows = new Set(receipt.lines.flatMap(({ rows }) => rows));
  const isNamed = (row: string) => [...shared].some((name) => row.startsWith(name));
  for (const row of rowsAboutUser(receipt.rows, lineRows, isNamed)) hidden.add(row);

  const redaction: Redaction = new Map(
    [...hidden]
      .sort((a, b) => a - b)
      .map((row) => [row, lineRows.has(row) ? null : valueSpan(receipt.rows[row])]),
  );
  checkNothingLeft(receipt, redaction, personal, isNamed);
  return redaction;
}

function rowsAboutUser(
  texts: string[],
  lineRows: Set<number>,
  isNamed: (row: string) => boolean,
): number[] {
  // How it was paid is printed between the total and the number of articles, where late items
  // can be too. Further down, the loyalty section names products a second time.
  let isPaying = false;
  let isLoyalty = false;
  const found = texts.flatMap((text, i) => {
    const row = withoutSpaces(text);
    const isLine = lineRows.has(i);
    let isHidden = row.startsWith("Dont") || PERSONAL.test(row);
    if (!isLine && (TOTALS.test(row) || WITHOUT_EFFECT.test(singleSpaced(text)))) isHidden = true;

    if (row.startsWith("MONTANTDU")) isPaying = true;
    else if (row.startsWith("Nombred'articles")) isPaying = false;
    else if (isPaying && !isLine) isHidden = true;

    if (row.startsWith("TOTALAVANTAGESCARTE")) isLoyalty = false;
    else if (row.startsWith("MESAVANTAGESCARTE")) isLoyalty = true;
    else if (isLoyalty && !isNamed(row)) isHidden = true;

    return isHidden ? [i] : [];
  });
  if (isLoyalty) throw new Error("la partie fidélité n'a pas de fin");
  return found;
}

/** The value on a row whose words tell nothing, or null if all of it must be hidden. */
function valueSpan(text: string): Span | null {
  const value = VALUES.map((pattern) => pattern.exec(text)?.indices?.[1]).find(Boolean);
  if (!value) return null;
  const [start, end] = value;
  const before = text.slice(0, start);
  if (AMOUNT.test(before + text.slice(end))) return null;
  // Over the blank before an amount, so that the bar doesn't tell how many digits it has.
  const blank = before.length - before.trimEnd().length;
  return [start - Math.max(0, Math.min(blank - 1, WIDEST_AMOUNT - (end - start))), end];
}

/** Whatever the layout, never leaves the name of a personal item, nor the loyalty card. */
function checkNothingLeft(
  { rows, card }: Receipt,
  redaction: Redaction,
  personal: Set<string>,
  isNamed: (row: string) => boolean,
): void {
  rows.forEach((text, i) => {
    const span = redaction.get(i);
    if (span === null) return;
    const row = withoutSpaces(span ? `${text.slice(0, span[0])} ${text.slice(span[1])}` : text);
    if (!isNamed(row) && [...personal].some((name) => row.includes(name))) {
      throw new Error(`un article personnel reste visible, ligne ${i + 1}`);
    }
    if (card && row.includes(card)) {
      throw new Error("le numéro de la carte de fidélité reste visible");
    }
  });
}
