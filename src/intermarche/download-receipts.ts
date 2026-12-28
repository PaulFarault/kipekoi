import { receiptAddress, transactionAddress } from "./addresses.ts";

/** What the open page of the site uses to call its API. */
export interface SiteSession {
  customer: string;
  headers: Record<string, string>;
}

export interface SiteAnswer {
  status: number;
  bytes: ArrayBuffer;
}

/** Its message is for the user. */
export class SiteError extends Error {
  /** Whether reloading the page of the site may help. */
  readonly canReload: boolean;

  constructor(message: string, { canReload = false } = {}) {
    super(message);
    this.canReload = canReload;
  }
}

const reloadFirst = (what: string) =>
  new SiteError(`${what}Rechargez la page des reçus, puis réessayez.`, { canReload: true });

/**
 * The PDFs of the receipts of a transaction: all of them, or an error. Stops at the first
 * refusal of the site, without trying again.
 */
export async function downloadReceipts(
  transactionId: string,
  session: SiteSession | null,
  send: (address: string, headers: Record<string, string>) => Promise<SiteAnswer>,
): Promise<ArrayBuffer[]> {
  if (!session) throw reloadFirst("");
  const { customer, headers } = session;
  const request = async (address: string) => checked(await send(address, headers));

  const answer = await request(transactionAddress(customer, transactionId));
  const transaction = JSON.parse(new TextDecoder().decode(answer));
  const receipts: { type: string; receiptId: string }[] = transaction?.receipt ?? [];
  const pdfs: ArrayBuffer[] = [];
  for (const { type, receiptId } of receipts) {
    if (type !== "RECEIPT_TRANSACTION") continue; // such as a card slip
    const bytes = await request(receiptAddress(customer, receiptId));
    if (!startOf(bytes).startsWith("%PDF-"))
      throw new Error("le fichier téléchargé n'est pas un PDF");
    pdfs.push(bytes);
  }
  if (!pdfs.length) throw new SiteError("Le site n'a pas (encore) le reçu de cet achat.");
  return pdfs;
}

function checked({ status, bytes }: SiteAnswer): ArrayBuffer {
  if (status === 401) throw reloadFirst("Session expirée (401). ");
  if (status === 403 || status === 429) {
    throw new SiteError(`Le site a refusé la requête (${status}). Attendez avant de réessayer.`);
  }
  if (status !== 200) throw new Error(`HTTP ${status}`);
  if (startOf(bytes).trimStart().startsWith("<")) {
    throw reloadFirst(
      "Le site a renvoyé une page au lieu des données, sans doute un CAPTCHA ou une connexion. ",
    );
  }
  return bytes;
}

const startOf = (bytes: ArrayBuffer): string =>
  new TextDecoder().decode(new Uint8Array(bytes).subarray(0, 100));
