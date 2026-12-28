import type { AppState } from "../domain/app-state.ts";
import type { Choice } from "../domain/choice.ts";
import type { Products } from "../domain/products/product.ts";
import { readAll, write } from "./database.ts";
import { readSetting } from "./settings.ts";

export async function loadState(): Promise<AppState> {
  const [people, products, tricount, choices] = await Promise.all([
    readSetting("people"),
    readSetting("products"),
    readSetting("tricount"),
    readAll("choices"),
  ]);
  return {
    me: people?.me ?? "",
    others: people?.others ?? [],
    products: products ?? {},
    choices: new Map(choices.map((choice) => [choice.id, choice])),
    tricount: tricount ?? null,
  };
}

export const saveState = ({ me, others, products, tricount, choices }: AppState): Promise<void> =>
  write(["settings", "choices"], (stores) => {
    stores.settings.put({ me, others }, "people");
    stores.settings.put(products, "products");
    stores.settings.put(tricount, "tricount");
    for (const choice of choices.values()) stores.choices.put(choice);
  });

/**
 * Changes the products, from those saved: another page may have changed some meanwhile.
 * Resolves with all of them.
 */
export async function changeProducts(change: (products: Products) => Products): Promise<Products> {
  let products: Products = {};
  await write(["settings"], ({ settings }) => {
    const request: IDBRequest<Products | undefined> = settings.get("products");
    request.onsuccess = () => {
      products = change(request.result ?? {});
      settings.put(products, "products");
    };
  });
  return products;
}

/** The picture is that of the expense, kept until the receipt is sorted again. */
export const saveChoice = (choice: Choice, picture?: Blob): Promise<void> =>
  write(["choices", "images"], ({ choices, images }) => {
    choices.put(choice);
    if (picture) images.put(picture, choice.id);
    else if (choice.status === "review") images.delete(choice.id);
  });

export const deleteChoice = (id: string): Promise<void> =>
  write(["choices"], ({ choices }) => {
    choices.delete(id);
  });
