import { type Habits, withRule } from "./habits.ts";
import { withProduct } from "./product.ts";
import { mainWord } from "./readable-name.ts";
import { newRule, type Rule, ruleFor, tokensOf } from "./rules.ts";

export interface Addition {
  habits: Habits;
  /** What the product is recognised by from then on. */
  words: string;
  /** The other products that come along. */
  followers: string[];
}

/** A product put in a group, which it then follows, with the others (`labels`) that are alike. */
export function additionTo(habits: Habits, label: string, rule: Rule, labels: string[]): Addition {
  const words = wordsToKeep(habits.rules, label, rule, labels);
  const changed = { ...rule, words: [...new Set([...rule.words, words])] };
  const added = withRule(habits, changed);
  const products = withProduct(added, label, { share: rule.share });
  const followers = labels.filter(
    (other) =>
      other !== label &&
      ruleFor(other, [changed]) &&
      ruleFor(other, added.rules) === changed &&
      ruleFor(other, habits.rules)?.id !== rule.id,
  );
  return { habits: { ...added, products }, words, followers };
}

/**
 * What the product is, with as many of the next words as it takes for it to leave its group, and
 * for no other product to leave another one.
 */
function wordsToKeep(rules: Rule[], label: string, { id }: Rule, labels: string[]): string {
  const tokens = tokensOf(label);
  const words = tokens
    .slice(Math.max(0, tokens.indexOf(mainWord(label))))
    .filter((token) => /^[a-z]{3,}$/.test(token));
  for (let count = 1; count <= words.length; count++) {
    const proposed = words.slice(0, count).join(" ");
    const rule = newRule([proposed], "ask");
    const isMoved = (other: string) => ruleFor(other, [...rules, rule]) === rule;
    const isTaken = (other: string) => {
      if (other === label || !ruleFor(other, [rule])) return false;
      const now = ruleFor(other, rules);
      return now !== null && now.id !== id && isMoved(other);
    };
    if (isMoved(label) && !labels.some(isTaken)) return proposed;
  }
  return tokens.join(" ");
}
