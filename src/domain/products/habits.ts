import type { Products, UsualShare } from "./product.ts";
import { type Rule, ruleFor, withOrAdded } from "./rules.ts";
import { USUALLY_SHARED, usualRules } from "./usual-rules.ts";

/** What is usually shared, for all receipts. */
export interface Habits {
  /** The last one made comes first. */
  rules: Rule[];
  /** What was chosen for some products wins over the rules. */
  products: Products;
}

/** Who a product is for if nothing was chosen for it: asked if no rule is about it. */
export const shareOfRules = (label: string, rules: Rule[]): UsualShare =>
  ruleFor(label, rules)?.share ?? "ask";

export const usualShare = (label: string, { products, rules }: Habits): UsualShare =>
  products[label]?.split ?? shareOfRules(label, rules);

/** A rule added, or changed if it is there. What was chosen for products stays. */
export const withRule = ({ rules, products }: Habits, rule: Rule): Habits => ({
  rules: withOrAdded(rules, rule),
  products,
});

export const withoutRule = ({ rules, products }: Habits, { id }: Rule): Habits => ({
  rules: rules.filter((rule) => rule.id !== id),
  products,
});

/** Whether the user made it: the first ones have their name as id. */
const isOwnRule = ({ id }: Rule): boolean => /^[\da-f]{8}-[\da-f-]{27}$/.test(id);

/**
 * With the first rules again, whatever they were changed to. What they tick stays, and so do the
 * rules that were made and who each of the products (by label) is for, unless it was asked.
 */
export function withUsualRules(habits: Habits, labels: string[]): Habits {
  const before = new Map(habits.rules.map((rule) => [rule.id, rule]));
  const usual = usualRules().map((rule) => ({
    ...rule,
    share: before.get(rule.id)?.share ?? rule.share,
  }));
  const rules = [...habits.rules.filter(isOwnRule), ...usual];
  const products = { ...habits.products };
  for (const label of labels) {
    const split = usualShare(label, habits);
    if (split !== "ask") products[label] = { ...products[label], split };
  }
  return withoutNeedless({ rules, products });
}

/** What was chosen for a product isn't kept if the rules tell the same: it follows them. */
export const withoutNeedless = ({ rules, products }: Habits): Habits => ({
  rules,
  products: Object.fromEntries(
    Object.entries(products).flatMap(([label, product]) => {
      const { split, ...rest } = product;
      if (!split || split !== shareOfRules(label, rules)) return [[label, product]];
      return Object.keys(rest).length ? [[label, rest]] : [];
    }),
  ),
});

/** As saved by any version. */
export interface SavedHabits {
  rules?: Rule[];
  products?: Products;
  /** Before there were rules: the names of those that are shared. */
  sharedCategories?: string[];
}

export function habitsFrom({ rules, products = {}, sharedCategories }: SavedHabits): Habits {
  if (rules) return { rules, products };
  return withoutNeedless({ rules: usualRules(sharedCategories ?? USUALLY_SHARED), products });
}
