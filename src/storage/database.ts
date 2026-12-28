import type { Choice } from "../domain/choice.ts";
import type { Receipt } from "../domain/receipt.ts";
import type { Settings } from "./settings.ts";

/** A PDF just downloaded. `name` is only to talk about it. */
export interface NewPdf {
  name: string;
  bytes: ArrayBuffer;
}

/** What the extension keeps, in this browser only. */
export interface Stores {
  /** Receipts not read yet, by order of arrival. */
  inbox: { key: number; value: NewPdf };
  /** What was read, by receipt. */
  receipts: { key: string; value: Receipt };
  /** What was decided, by receipt, even for some that aren't here yet. */
  choices: { key: string; value: Choice };
  /** The files, by receipt, until they are done. */
  pdfs: { key: string; value: ArrayBuffer };
  /** The pictures to share, by receipt. */
  images: { key: string; value: Blob };
  settings: { key: keyof Settings; value: Settings[keyof Settings] };
}
type StoreName = keyof Stores;

const OPTIONS: Record<StoreName, IDBObjectStoreParameters> = {
  inbox: { autoIncrement: true },
  receipts: { keyPath: "id" },
  choices: { keyPath: "id" },
  pdfs: {},
  images: {},
  settings: {},
};

let database: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  const request = indexedDB.open("receipts", 1);
  request.onupgradeneeded = () => {
    for (const [name, options] of Object.entries(OPTIONS))
      request.result.createObjectStore(name, options);
  };
  return resultOf(request);
}

const resultOf = <T>(request: IDBRequest<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

function connect(): Promise<IDBDatabase> {
  database ??= openDatabase().catch((error) => {
    database = null; // can be tried again
    throw error;
  });
  return database;
}

export async function readOne<S extends StoreName>(
  store: S,
  key: Stores[S]["key"],
): Promise<Stores[S]["value"] | undefined> {
  return resultOf((await connect()).transaction(store).objectStore(store).get(key));
}

export async function readAll<S extends StoreName>(store: S): Promise<Stores[S]["value"][]> {
  return resultOf((await connect()).transaction(store).objectStore(store).getAll());
}

export async function readKeys<S extends StoreName>(store: S): Promise<Stores[S]["key"][]> {
  const keys = await resultOf((await connect()).transaction(store).objectStore(store).getAllKeys());
  return keys as Stores[S]["key"][];
}

/** Writes in some stores: everything, or nothing. */
export async function write<S extends StoreName>(
  names: S[],
  work: (stores: { [N in S]: IDBObjectStore }) => void,
): Promise<void> {
  const transaction = (await connect()).transaction(names, "readwrite");
  const isDone = new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error ?? new Error("écriture annulée"));
  });
  const stores = Object.fromEntries(names.map((name) => [name, transaction.objectStore(name)]));
  try {
    work(stores as { [N in S]: IDBObjectStore });
  } catch (error) {
    transaction.abort();
    await isDone.catch(() => {});
    throw error;
  }
  await isDone;
}
