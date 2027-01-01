import type { UsualShare } from "./product.ts";

/** A group of products, as users call it: those whose printed name has some words. */
export interface Rule {
  id: string;
  name: string;
  /** Any of them is enough. One may be several words: all of them must be there, in any order. */
  words: string[];
  share: UsualShare;
}

/** Shorter words are only found whole, or as a plural: "ph" isn't in "Philips". */
const SHORTEST_START = 4;

/** The words of a name, without accents nor punctuation. */
export const tokensOf = (text: string): string[] =>
  text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replaceAll("œ", "oe")
    .split(/[^a-z0-9&]+/)
    .filter((word) => /[a-z0-9]/.test(word));

/** One made from some words, named after them unless it has a name. */
export const newRule = (words: string[], share: UsualShare): Rule => ({
  id: crypto.randomUUID(),
  name: words[0] ?? "",
  words,
  share,
});

/** The rules with this one, changed if it is there, or else first. */
export const withOrAdded = (rules: Rule[], rule: Rule): Rule[] =>
  rules.some(({ id }) => id === rule.id)
    ? rules.map((other) => (other.id === rule.id ? rule : other))
    : [rule, ...rules];

/** What was typed, as the words of a rule: separated by commas. */
export const wordsOf = (text: string): string[] => [
  ...new Set(text.split(/[,;\n]/).flatMap((part) => tokensOf(part).join(" ") || [])),
];

/** Labels aren't longer: the last word of these may be cut. */
const CUT_AT = 20;

/** Where a word is in a name, or -1. */
const placeOf = (word: string, tokens: string[], isCut: boolean): number =>
  tokens.findIndex(
    (token, i) =>
      token === word ||
      (word.length === SHORTEST_START - 1 && token === `${word}s`) ||
      (word.length >= SHORTEST_START && token.startsWith(word)) ||
      (isCut &&
        i === tokens.length - 1 &&
        token.length >= SHORTEST_START &&
        word.startsWith(token)),
  );

const SPLIT = new WeakMap<Rule, string[][]>();
function splitWords(rule: Rule): string[][] {
  const known = SPLIT.get(rule);
  if (known) return known;
  const split = rule.words.map(tokensOf).filter(({ length }) => length);
  SPLIT.set(rule, split);
  return split;
}

/**
 * The rule for a product: the one found first in its name, as what it is comes before what it is
 * made of: "jus d'orange", "pizza jambon". Then the one with the longest words, then the first.
 */
export function ruleFor(label: string, rules: Rule[]): Rule | null {
  const tokens = tokensOf(label);
  const isCut = label.length >= CUT_AT - 1; // the space before a cut word isn't printed
  let best: Rule | null = null;
  let first = Number.POSITIVE_INFINITY;
  let longest = 0;
  for (const rule of rules) {
    for (const words of splitWords(rule)) {
      const places = words.map((word) => placeOf(word, tokens, isCut));
      if (places.includes(-1)) continue;
      const place = Math.min(...places);
      const length = words.reduce(
        (sum, word, i) => sum + Math.min(word.length, tokens[places[i]].length), // one may be cut
        0,
      );
      if (place > first || (place === first && length <= longest)) continue;
      best = rule;
      first = place;
      longest = length;
    }
  }
  return best;
}
