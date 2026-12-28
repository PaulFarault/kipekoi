import { newPublicKey } from "./public-key.ts";

export const TRICOUNT_ORIGIN = "https://api.tricount.bunq.com";
/** The server refuses other clients, and versions of the application that are too old. */
const APP = "com.bunq.tricount.android:RELEASE:14.10.1:500004160:ANDROID:13:C";
const TIMEOUT = 30_000; // ms

/** What identifies this browser. */
export interface Device {
  app: string;
  key: string;
  /** Given at each connection. Without it, Tricount refuses the same device the next time. */
  token?: string;
}

/** Where the device is kept: null the first time. */
export interface DeviceStore {
  load(): Promise<Device | null>;
  save(device: Device): Promise<void>;
}

interface Session {
  app: string;
  token: string;
  user: number;
}

/** What an answer holds: a list of objects, each named after its kind. */
type Answer = Record<string, unknown>[];
export const find = <T>(answer: Answer, kind: string): T | undefined =>
  answer.find((item) => kind in item)?.[kind] as T | undefined;

/**
 * The API of Tricount. There is no official one: this does what the Android application does,
 * as described by https://github.com/elrandar/tricount-api (MIT), and may stop working at any
 * time.
 */
export class TricountApi {
  #devices: DeviceStore;
  #fetch: typeof fetch;
  #session: Promise<Session> | null = null;

  constructor(devices: DeviceStore, fetcher: typeof fetch = (...args) => fetch(...args)) {
    this.#devices = devices;
    this.#fetch = fetcher;
  }

  get(path: string): Promise<Answer> {
    return this.#callAsUser("GET", path);
  }

  post(path: string, json: unknown): Promise<Answer> {
    return this.#callAsUser("POST", path, asJson(json));
  }

  postImage(path: string, image: Blob): Promise<Answer> {
    const headers = { "Content-Type": image.type, "X-Bunq-Attachment-Description": "" };
    return this.#callAsUser("POST", path, { body: image, headers });
  }

  /** `path` is inside of what belongs to the user. */
  async #callAsUser(method: string, path: string, content?: Content): Promise<Answer> {
    this.#session ??= this.#connect().catch((error) => {
      this.#session = null; // can be tried again
      throw error;
    });
    const { app, token, user } = await this.#session;
    return this.#call(method, `/user/${user}${path}`, { app, token }, content);
  }

  async #connect(): Promise<Session> {
    const device = (await this.#devices.load()) ?? {
      app: crypto.randomUUID(),
      key: await newPublicKey(),
    };
    const answer = await this.#call(
      "POST",
      "/session-registry-installation",
      device,
      asJson({
        app_installation_uuid: device.app,
        client_public_key: device.key,
        device_description: "Android",
      }),
    );
    const token = find<{ token: string }>(answer, "Token")?.token;
    const user = find<{ id: number }>(answer, "UserPerson")?.id;
    if (!token || !user) throw new Error("connexion à Tricount non comprise");
    const deviceToken = find<{ token: string }>(answer, "TokenDevice")?.token ?? device.token;
    await this.#devices.save({ ...device, token: deviceToken });
    return { app: device.app, token, user };
  }

  async #call(
    method: string,
    path: string,
    { app, token }: { app: string; token?: string },
    { body, headers }: Content = {},
  ): Promise<Answer> {
    let response: Response;
    try {
      response = await this.#fetch(`${TRICOUNT_ORIGIN}/v1${path}`, {
        method,
        body,
        credentials: "omit",
        cache: "no-store",
        signal: AbortSignal.timeout(TIMEOUT),
        headers: {
          "User-Agent": APP,
          "app-id": app,
          "X-Bunq-Client-Request-Id": crypto.randomUUID(),
          ...(token && { "X-Bunq-Client-Authentication": token }),
          ...headers,
        },
      });
    } catch {
      throw new Error("Tricount ne répond pas"); // the original one has the link in it
    }
    const answer = await response.json().catch(() => null);
    if (!response.ok) throw refusal(response.status, answer?.Error?.[0]?.error_description ?? "");
    if (!Array.isArray(answer?.Response)) throw new Error("réponse de Tricount non comprise");
    return answer.Response;
  }
}

interface Content {
  body?: BodyInit;
  headers?: Record<string, string>;
}

const asJson = (json: unknown): Content => ({
  body: JSON.stringify(json),
  headers: { "Content-Type": "application/json" },
});

function refusal(status: number, reason: string): Error {
  if (status === 422 && /update|client/i.test(reason)) {
    return new Error(
      "Tricount refuse cette version de l'extension : ajoutez la dépense à la main, en attendant une mise à jour",
    );
  }
  return new Error(`Tricount a refusé (${status}${reason && ` : ${reason}`})`);
}
