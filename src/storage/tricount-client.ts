import { TricountClient } from "../tricount/client.ts";
import { readSetting, writeSetting } from "./settings.ts";

/** A connection to Tricount, as the same device each time. */
export const newTricountClient = (): TricountClient =>
  new TricountClient({
    load: async () => (await readSetting("tricountDevice")) ?? null,
    save: (device) => writeSetting("tricountDevice", device),
  });
