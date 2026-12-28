import { guessProduct } from "./guess.ts";
import { readableName } from "./readable-name.ts";

/** Who a product is usually for: everyone, whoever paid, or asked each time. */
export type UsualShare = "everyone" | "payer" | "ask";

/** What was chosen by hand for a product, for all receipts. */
export interface ProductChoice {
  split: UsualShare;
  /** Its name, unless it is the one made from the label. */
  title?: string;
}

/** By label: the name as printed on the receipts. */
export type Products = Record<string, ProductChoice>;

export interface Product {
  label: string;
  name: string;
  share: UsualShare;
  /** Whether its name or share isn't the one guessed. */
  isChanged: boolean;
}

export const productName = (label: string, products: Products): string =>
  products[label]?.title ?? readableName(label);

export const usualShare = (label: string, products: Products): UsualShare =>
  products[label]?.split ?? guessProduct(label).share;

export function productOf(label: string, products: Products): Product {
  const share = usualShare(label, products);
  return {
    label,
    name: productName(label, products),
    share,
    isChanged: products[label]?.title !== undefined || share !== guessProduct(label).share,
  };
}

/** The products once one was changed: a new name, only kept if it isn't the usual one, or share. */
export function withProduct(
  products: Products,
  label: string,
  { name, share }: { name?: string; share?: UsualShare },
): Products {
  const typed = name?.trim();
  const title = name === undefined ? products[label]?.title : typed;
  const isUsual = !title || title === readableName(label);
  return {
    ...products,
    [label]: { split: share ?? usualShare(label, products), ...(!isUsual && { title }) },
  };
}

/** The products once one is as guessed again. */
export function withoutProduct(products: Products, label: string): Products {
  const { [label]: _, ...others } = products;
  return others;
}
