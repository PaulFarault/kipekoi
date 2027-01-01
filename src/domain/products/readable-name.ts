import { BRANDS, NOISE, VOCABULARY, WORDS } from "./name-data.ts";
import { tokensOf as tokensIn } from "./rules.ts";

const CUT_AT = 20; // characters: labels are not longer

const BRAND_PATTERNS = Object.entries(BRANDS).flatMap(([sources, name]) =>
  sources.split("|").map((source) => {
    const end = source.endsWith("\\.") ? "" : "(?![A-Z])";
    return { name, pattern: new RegExp(`^(?:${source})${end}[ .-]*`) };
  }),
);
const LONGEST_PHRASE = Math.max(...Object.keys(WORDS).map((key) => key.split(" ").length));
const LINKING_WORD = /^$|^(à|au|aux|d|de|du|des|la|le|et|en|sans|avec|[ld]'|&|\/)$/;

const withoutAccents = (word: string): string =>
  word
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replaceAll("œ", "oe")
    .replaceAll("Œ", "OE")
    .toUpperCase();
const ACCENTED = new Map(VOCABULARY.toReversed().map((word) => [withoutAccents(word), word]));

/**
 * A readable name for a product, from its abbreviated name on the receipt. Only for display: a
 * wrong name changes nothing else.
 */
export function readableName(label: string): string {
  const isCut = label.length >= CUT_AT - 1; // the space before a cut word isn't printed
  const isFull = label.length === CUT_AT;
  const { brand, rest } = withoutBrand(label.replace(/^\*/, "").toUpperCase());

  const tokens = tokensOf(rest);
  const words: string[] = [];
  for (let i = 0; i < tokens.length; ) {
    const size = phraseSize(tokens, i);
    const isLast = isCut && i === tokens.length - 1;
    words.push(
      size ? WORDS[tokens.slice(i, i + size).join(" ")] : readableWord(tokens[i], isLast, isFull),
    );
    i += size || 1;
  }
  while (isCut && words.length > 1 && LINKING_WORD.test(words[words.length - 1])) words.pop();

  const name = words
    .filter(Boolean)
    .join(" ")
    .replace(/(?<![\p{L}\d])([ld]') /giu, "$1")
    .replace(/,$/, "")
    .trim();
  if (!name) return brand || label;
  return name[0].toUpperCase() + name.slice(1) + (brand && ` (${brand})`);
}

/** Without its first words that tell nothing, nor its brand. */
function withoutBrand(text: string): { brand: string; rest: string } {
  let brand = "";
  let rest = text;
  for (let before = ""; before !== rest; ) {
    before = rest;
    rest = rest.replace(NOISE, "");
    if (brand) continue;
    const found = BRAND_PATTERNS.find(({ pattern }) => {
      const match = rest.match(pattern);
      return match && match[0].length < rest.length; // something must be left
    });
    if (found) {
      rest = rest.replace(found.pattern, "");
      brand = found.name;
    }
  }
  return { brand, rest };
}

const tokensOf = (text: string): string[] =>
  text
    .replace(/(\d)\.(\d)/g, "$1,$2")
    .replace(/\*+/g, " ")
    .replace(/([A-Z])&([A-Z])/g, "$1 & $2")
    .split(/[\s.]+|(?<=[A-ZÀ-Ý])[-](?=[A-Z])|(?<=[A-Z]{3})\/(?=[A-Z])/)
    .filter((token) => token && token !== "-");

/** How many tokens, from this one, make the longest known abbreviation: 0 if none does. */
function phraseSize(tokens: string[], from: number): number {
  for (let size = Math.min(LONGEST_PHRASE, tokens.length - from); size; size--) {
    if (Object.hasOwn(WORDS, tokens.slice(from, from + size).join(" "))) return size;
  }
  return 0;
}

/** `isLast`: it may have been cut; `isFull`: it was, or ends exactly there. */
function readableWord(token: string, isLast: boolean, isFull: boolean): string {
  const known = ACCENTED.get(withoutAccents(token));
  if (known) return known;

  const measure = token.match(/^(\d+(?:,\d+)?)(KG|GR|G|CL|ML|L)$/);
  if (measure) return `${measure[1]} ${unitName(measure[2])}`;
  const isCutNumber = isLast && isFull; // which would be wrong
  if (isCutNumber && /^[\dX,/%*+&-]+$/.test(token)) return "";
  const several = token.match(/^(\d+)X(\d+)(G|CL|ML)$/);
  if (several) return `${several[1]} x ${several[2]} ${several[3].toLowerCase()}`;
  if (/^RG\d\d$/.test(token)) return `rouge 20${token.slice(2)}`; // a wine and its year
  if (/^X\d+$|^\d+X\d*$/.test(token)) return token.toLowerCase();
  if (/^\d/.test(token)) {
    if (isCutNumber) return "";
    return token.replace(/^(\d+(?:,\d+)?)D$/, "$1°").replace(/^(\d+(?:,\d+)?)T$/, "$1 tranches");
  }
  if (/^[LD]'./.test(token)) {
    return token.slice(0, 2).toLowerCase() + readableWord(token.slice(2), isLast, isFull);
  }
  return isLast ? completedWord(token) : token.toLowerCase();
}

const unitName = (unit: string): string =>
  unit === "GR" ? "g" : unit === "L" ? "L" : unit.toLowerCase();

function completedWord(token: string): string {
  if (token.length < 3) return "";
  const start = withoutAccents(token);
  const possible = VOCABULARY.filter((word) => withoutAccents(word).startsWith(start));
  if (possible.length) {
    // Singular and plural, or masculine and feminine: the first is close enough.
    const stem = withoutAccents(possible[0]).slice(0, -1);
    if (possible.every((word) => withoutAccents(word).startsWith(stem))) return possible[0];
  }
  return token.length < 4 ? "" : `${token.toLowerCase()}…`;
}

/** The word that tells the most what a product is: the first one that is neither a brand nor a size. */
export function mainWord(label: string): string {
  const { rest } = withoutBrand(label.replace(/^\*/, "").toUpperCase());
  const isWord = (token: string) => /^[a-z]{3,}$/.test(token);
  return tokensIn(rest).find(isWord) ?? tokensIn(label).find(isWord) ?? "";
}
