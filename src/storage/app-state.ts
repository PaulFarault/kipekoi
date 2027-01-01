import type { AppState } from "../domain/app-state.ts";
import type { Choice } from "../domain/choice.ts";
import type { Products } from "../domain/products/product.ts";
import { readAll, readKeys, write } from "./database.ts";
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

export const saveState = (state: AppState): Promise<void> =>
  write(["settings", "choices"], (stores) => putState(stores, state));

function putState(
  stores: { settings: IDBObjectStore; choices: IDBObjectStore },
  { me, others, products, tricount, choices }: AppState,
): void {
  stores.settings.put({ me, others }, "people");
  stores.settings.put(products, "products");
  stores.settings.put(tricount, "tricount");
  for (const choice of choices.values()) stores.choices.put(choice);
}

/**
 * Saves other choices instead of all those here. The pictures were made from the former ones, and
 * receipts without their PDF couldn't make new ones: they will be downloaded again.
 */
export async function replaceState(state: AppState): Promise<void> {
  const [receipts, pdfs] = await Promise.all([readKeys("receipts"), readKeys("pdfs")]);
  const withPdf = new Set(pdfs);
  await write(["settings", "choices", "images", "receipts"], (stores) => {
    stores.choices.clear();
    stores.images.clear();
    for (const id of receipts) if (!withPdf.has(id)) stores.receipts.delete(id);
    putState(stores, state);
  });
}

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
