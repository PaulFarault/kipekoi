import type { LinkedTricount } from "../domain/app-state.ts";
import type { Group } from "../domain/people.ts";
import type { Products } from "../domain/products/product.ts";
import type { Rule } from "../domain/products/rules.ts";
import type { Device } from "../tricount/api.ts";
import type { Card } from "../ui/look.ts";
import { readOne, write } from "./database.ts";

export interface Settings {
  people: Group;
  /** Missing until the user chooses. */
  rules: Rule[];
  /** Before there were rules. */
  sharedCategories: string[];
  products: Products;
  tricount: LinkedTricount | null;
  tricountDevice: Device;
  /** When the Tricount was last read to follow the expenses, and when it was last tried: Date.now(). */
  checked: number;
  tried: number;
  /** Whether PDFs are copied in the downloads folder. */
  savePdfs: boolean;
  /** That of buttons and links: "#00665a". */
  color: string;
  /** That of the icon. */
  card: Card;
}

export const readSetting = <K extends keyof Settings>(key: K): Promise<Settings[K] | undefined> =>
  readOne("settings", key) as Promise<Settings[K] | undefined>;

export const writeSetting = <K extends keyof Settings>(key: K, value: Settings[K]): Promise<void> =>
  write(["settings"], ({ settings }) => {
    settings.put(value, key);
  });
