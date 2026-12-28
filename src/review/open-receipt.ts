import { isReady, type ReadyState } from "../domain/app-state.ts";
import type { Receipt } from "../domain/receipt.ts";
import { type Row, receiptOfRow } from "../intermarche/receipt-list.ts";
import { announceChange, askBackground } from "../messages.ts";
import { loadState } from "../storage/app-state.ts";
import { readAll, readKeys, readOne, write } from "../storage/database.ts";
import { readReceipt } from "./picture/read-pdf.ts";

export interface OpenedReceipt {
  receipt: Receipt | null;
  state: ReadyState | null;
  /** What the user must know, or "". */
  notice: string;
}

export async function openReceipt(row: Row): Promise<OpenedReceipt> {
  const problem = await readNewPdfs();
  const [state, receipts] = await Promise.all([loadState(), readAll("receipts")]);
  if (!isReady(state)) {
    const notice = "Cliquez d'abord sur l'icône de l'extension pour connecter votre Tricount.";
    return { receipt: null, state: null, notice };
  }
  const receipt = receiptOfRow(row, receipts);
  return { receipt, state, notice: problem || (receipt ? "" : "Ce ticket n'a pas pu être lu.") };
}

/**
 * Reads the receipts just downloaded. One that can't be understood isn't kept: nothing reliable
 * could be shown from it. Resolves with what went wrong, or "".
 */
export async function readNewPdfs(): Promise<string> {
  const keys = await readKeys("inbox");
  if (!keys.length) return "";
  const unread: string[] = [];
  let unsaved = "";
  for (const key of keys) {
    const pdf = await readOne("inbox", key);
    if (!pdf) continue; // read by another window
    try {
      const receipt = await readReceipt(pdf.bytes);
      await write(["receipts", "pdfs"], ({ receipts, pdfs }) => {
        receipts.put(receipt);
        pdfs.put(pdf.bytes, receipt.id);
      });
      await askBackground("savePdf", receipt.id).catch((error) => {
        unsaved ||= error.message;
      });
    } catch (error) {
      unread.push(`${pdf.name} (${(error as Error).message})`);
    }
  }
  await write(["inbox"], ({ inbox }) => {
    for (const key of keys) inbox.delete(key);
  });
  announceChange();
  if (unread.length) return `Ticket non lu : ${unread.join(", ")}.`;
  return unsaved && `PDF pas enregistré dans Téléchargements : ${unsaved}.`;
}
