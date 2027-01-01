import { type Habits, shareOfRules } from "./habits.ts";
import { readableName } from "./readable-name.ts";
import { type Rule, ruleFor } from "./rules.ts";

/** Who a product is usually for: everyone, whoever paid, or asked each time. */
export type UsualShare = "everyone" | "payer" | "ask";

/** What was chosen by hand for a product, for all receipts. */
export interface ProductChoice {
  /** Unless it is that of the rules. */
  split?: UsualShare;
  /** Its name, unless it is the one made from the label. */
  title?: string;
}

/** By label: the name as printed on the receipts. */
export type Products = Record<string, ProductChoice>;

export interface Product {
  label: string;
  name: string;
  share: UsualShare;
  /** The rule about it, even if something else was chosen. */
  rule: Rule | null;
  /** Whether it was chosen for it, and isn't what its rule tells. */
  isChosen: boolean;
}

export const productName = (label: string, products: Products): string =>
  products[label]?.title ?? readableName(label);

export function productOf(label: string, habits: Habits): Product {
  const rule = ruleFor(label, habits.rules);
  const split = habits.products[label]?.split;
  const usual = rule?.share ?? "ask";
  return {
    label,
    name: productName(label, habits.products),
    share: split ?? usual,
    rule,
    isChosen: split !== undefined && split !== usual,
  };
}

/** The products once one was changed. Only what isn't as usual is kept: the rest may still change. */
export function withProduct(
  habits: Habits,
  label: string,
  { name, share }: { name?: string; share?: UsualShare },
): Products {
  const { products } = habits;
  const title = name === undefined ? products[label]?.title : name.trim();
  const split = share ?? products[label]?.split;
  const isUsualName = !title || title === readableName(label);
  const isUsualShare =
    !split || (share !== undefined && share === shareOfRules(label, habits.rules));
  const choice: ProductChoice = {
    ...(!isUsualShare && { split }),
    ...(!isUsualName && { title }),
  };
  const { [label]: _, ...others } = products;
  return Object.keys(choice).length ? { ...others, [label]: choice } : others;
}
