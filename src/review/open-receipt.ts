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

/** Told before each receipt is read: which one it is, from 1, and how many there are. */
type OnProgress = (current: number, count: number) => void;

export async function openReceipt(row: Row, onProgress: OnProgress): Promise<OpenedReceipt> {
  const problem = await readNewPdfs(onProgress);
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
 * could be shown from it. Resolves with what went wrong, or "". If the window is closed meanwhile,
 * those already read are kept, and the next one goes on with the others.
 */
export async function readNewPdfs(onProgress: OnProgress = () => {}): Promise<string> {
  const keys = await readKeys("inbox");
  if (!keys.length) return "";
  const unread: string[] = [];
  let unsaved = "";
  for (const [i, key] of keys.entries()) {
    onProgress(i + 1, keys.length);
    const pdf = await readOne("inbox", key);
    if (!pdf) continue; // read by another window
    try {
      const receipt = await readReceipt(pdf.bytes);
      await write(["inbox", "receipts", "pdfs"], ({ inbox, receipts, pdfs }) => {
        receipts.put(receipt);
        pdfs.put(pdf.bytes, receipt.id);
        inbox.delete(key);
      });
      await askBackground("savePdf", receipt.id).catch((error) => {
        unsaved ||= error.message;
      });
    } catch (error) {
      const isSaved = await askBackground("saveUnreadPdf", key).catch((failure) => {
        console.error(failure);
        return false;
      });
      const where = isSaved ? ", PDF enregistré dans Téléchargements" : "";
      unread.push(`${pdf.name} (${(error as Error).message})${where}`);
      await write(["inbox"], ({ inbox }) => {
        inbox.delete(key);
      });
    }
  }
  announceChange();
  if (unread.length) return `Ticket non lu : ${unread.join(", ")}.`;
  return unsaved && `PDF pas enregistré dans Téléchargements : ${unsaved}.`;
}
