import type { AppState } from "../domain/app-state.ts";
import type { Choice } from "../domain/choice.ts";
import { type Habits, habitsFrom, type SavedHabits } from "../domain/products/habits.ts";
import { readAll, readKeys, write } from "./database.ts";
import { readSetting } from "./settings.ts";

export async function loadState(): Promise<AppState> {
  const [people, rules, sharedCategories, products, tricount, choices] = await Promise.all([
    readSetting("people"),
    readSetting("rules"),
    readSetting("sharedCategories"),
    readSetting("products"),
    readSetting("tricount"),
    readAll("choices"),
  ]);
  return {
    me: people?.me ?? "",
    others: people?.others ?? [],
    ...habitsFrom({ rules, sharedCategories, products }),
    choices: new Map(choices.map((choice) => [choice.id, choice])),
    tricount: tricount ?? null,
  };
}

export const saveState = (state: AppState): Promise<void> =>
  write(["settings", "choices"], (stores) => putState(stores, state));

function putState(
  stores: { settings: IDBObjectStore; choices: IDBObjectStore },
  { me, others, rules, products, tricount, choices }: AppState,
): void {
  stores.settings.put({ me, others }, "people");
  putHabits(stores.settings, { rules, products });
  stores.settings.put(tricount, "tricount");
  for (const choice of choices.values()) stores.choices.put(choice);
}

function putHabits(settings: IDBObjectStore, { rules, products }: Habits): void {
  settings.put(rules, "rules");
  settings.put(products, "products");
  settings.delete("sharedCategories");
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
 * Changes what is usually shared, from what is saved: another page may have changed it meanwhile.
 * Resolves with all of it.
 */
export async function changeHabits(change: (habits: Habits) => Partial<Habits>): Promise<Habits> {
  let habits = habitsFrom({});
  await write(["settings"], ({ settings }) => {
    const read = <K extends keyof SavedHabits>(key: K): IDBRequest<SavedHabits[K]> =>
      settings.get(key);
    const rules = read("rules");
    const sharedCategories = read("sharedCategories");
    const products = read("products");
    // Requests are answered in order: all are there.
    products.onsuccess = () => {
      habits = habitsFrom({
        rules: rules.result,
        sharedCategories: sharedCategories.result,
        products: products.result,
      });
      habits = { ...habits, ...change(habits) };
      putHabits(settings, habits);
    };
  });
  return habits;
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
