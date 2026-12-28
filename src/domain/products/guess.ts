import type { UsualShare } from "./product.ts";
import { RULES } from "./rules.ts";
import { wordPattern } from "./word-pattern.ts";

export interface Guess {
  category: string;
  share: UsualShare;
}

export const OTHER_FOOD = "Autre alimentation";
export const NOT_FOOD = "Non alimentaire";

const PATTERNS = RULES.map(([category, share, source]) => ({
  category,
  share,
  pattern: wordPattern(source),
}));

/**
 * What a product probably is, only used until something is chosen for it. `vat` is the rate
 * printed on the receipt: 20% is hardly ever food.
 */
export function guessProduct(label: string, vat = ""): Guess {
  const rule = PATTERNS.find(({ pattern }) => pattern.test(label));
  if (rule) return { category: rule.category, share: rule.share };
  return { category: vat.startsWith("20") ? NOT_FOOD : OTHER_FOOD, share: "ask" };
}
