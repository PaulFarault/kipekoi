import type { Choice } from "./choice.ts";
import type { Group, Name } from "./people.ts";
import type { Products } from "./products/product.ts";

/** A participant of the Tricount. */
export interface Member {
  uuid: string;
  name: string;
}

export interface TricountInfo {
  /** The secret of its sharing link, enough to read and change it. */
  link: string;
  title: string;
  /** Its participants when it was last chosen. */
  known: Member[];
}

/** The Tricount in use, and the uuid there of each person of the group. */
export interface LinkedTricount extends TricountInfo {
  members: Record<Name, string>;
}

/** All that was set and decided. */
export interface AppState extends Group {
  products: Products;
  /** By receipt, even for some that aren't here yet. */
  choices: Map<string, Choice>;
  tricount: LinkedTricount | null;
}

/** With everything needed: nothing is done on the site before. */
export type ReadyState = AppState & { tricount: LinkedTricount };

export const isReady = (state: AppState): state is ReadyState =>
  Boolean(state.me && state.tricount?.members[state.me]);
