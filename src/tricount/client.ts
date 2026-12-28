import type { Member } from "../domain/app-state.ts";
import type { TricountEntry } from "../domain/follow-up.ts";
import { type DeviceStore, find, TricountApi } from "./api.ts";
import { entryRequest, type NewExpense, type RawEntry, readEntry } from "./entry.ts";

export interface Tricount {
  id: number;
  title: string;
  currency: string;
  isOpen: boolean;
  members: Member[];
  entries: TricountEntry[];
}

interface RawTricount {
  id: number;
  title: string;
  currency: string;
  status: string;
  memberships?: Record<
    string,
    { uuid: string; status?: string; alias?: { display_name?: string } }
  >[];
  all_registry_entry?: Record<string, RawEntry>[];
}

/** The only thing in each object, which is named after its kind. */
const unwrapped = <T>(list: Record<string, T>[] = []): T[] =>
  list.map((item) => Object.values(item)[0]);

/** Reads a Tricount and adds expenses to it. Never changes nor deletes anything there. */
export class TricountClient {
  #api: TricountApi;

  constructor(devices: DeviceStore, fetcher?: typeof fetch) {
    this.#api = new TricountApi(devices, fetcher);
  }

  /** `link` is the secret of its sharing link. */
  async read(link: string): Promise<Tricount> {
    const answer = await this.#api.get(
      `/registry?public_identifier_token=${encodeURIComponent(link)}`,
    );
    const raw = find<RawTricount>(answer, "Registry");
    if (!raw?.id) throw new Error("Tricount introuvable : vérifiez le lien");
    return {
      id: raw.id,
      title: raw.title,
      currency: raw.currency,
      isOpen: raw.status !== "READ_ONLY",
      members: unwrapped(raw.memberships)
        .filter(({ status = "ACTIVE" }) => status === "ACTIVE")
        .map(({ uuid, alias }) => ({ uuid, name: alias?.display_name ?? uuid })),
      entries: unwrapped(raw.all_registry_entry)
        .filter(({ status }) => status === "ACTIVE")
        .map(readEntry),
    };
  }

  /** Reads it for the first time: needed once, before adding anything. */
  async join(link: string): Promise<Tricount> {
    await this.#api.post("/registry-synchronization", {
      all_registry_active: [{ public_identifier_token: link }],
      all_registry_archived: [],
      all_registry_deleted: [],
    });
    return this.read(link);
  }

  /** Tricount doesn't add twice an expense with the same uuid: safe to repeat. */
  async add({ id, currency }: Tricount, expense: NewExpense, picture: Blob): Promise<void> {
    const answer = await this.#api.postImage(`/registry/${id}/attachment`, picture);
    const attachment = find<{ id: number }>(answer, "Id")?.id;
    await this.#api.post(
      `/registry/${id}/registry-entry`,
      entryRequest(expense, { currency, attachment }),
    );
  }
}
