import { divide } from "../domain/division.ts";
import type { Receipt } from "../domain/receipt.ts";
import { loadState } from "../storage/app-state.ts";
import { readAll, readKeys, readOne, write } from "../storage/database.ts";
import { readSetting } from "../storage/settings.ts";

const FOLDER = "intermarche"; // inside Downloads: extensions can't write elsewhere

/** Copies the PDF of a receipt in the downloads folder, if that is wanted. Whether it was. */
export async function savePdf(id: string): Promise<boolean> {
  if (!(await readSetting("savePdfs"))) return false;
  if (!browser.downloads) {
    throw new Error("Firefox n'a plus l'autorisation de télécharger : revoyez les réglages");
  }
  const [receipt, bytes] = await Promise.all([readOne("receipts", id), readOne("pdfs", id)]);
  if (!receipt || !bytes) return false;
  const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
  try {
    const filename = `${FOLDER}/${fileName(receipt)}`;
    await finished(
      await browser.downloads.download({
        url,
        filename,
        saveAs: false,
        conflictAction: "overwrite",
      }),
    );
  } finally {
    URL.revokeObjectURL(url);
  }
  return true;
}

export async function savePdfs(): Promise<number> {
  let count = 0;
  for (const id of await readKeys("pdfs")) if (await savePdf(id)) count++;
  return count;
}

const fileName = ({ when, total }: Receipt): string =>
  `${when.replaceAll(":", "-").replace("T", "_")}_${(total / 100).toFixed(2)}EUR.pdf`;

/** Waits until a file is entirely written. */
async function finished(id: number): Promise<void> {
  for (;;) {
    const [item] = await browser.downloads.search({ id });
    if (item?.state === "complete") return;
    if (!item || item.state === "interrupted") {
      throw new Error(`impossible d'enregistrer le fichier (${item?.error ?? "supprimé"})`);
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}

/** Forgets the PDFs of the receipts that are done: only their picture may still be needed. */
export async function deleteUselessPdfs(): Promise<void> {
  const [state, pictures, receipts, pdfs] = await Promise.all([
    loadState(),
    readKeys("images"),
    readAll("receipts"),
    readKeys("pdfs"),
  ]);
  const useless = receipts.filter((receipt) => {
    const choice = state.choices.get(receipt.id);
    if (!pdfs.includes(receipt.id) || choice?.status !== "done") return false;
    if (choice.skipped || pictures.includes(receipt.id)) return true;
    return !divide(receipt, choice, state).sharedLines.length;
  });
  await write(["pdfs"], (stores) => {
    for (const { id } of useless) stores.pdfs.delete(id);
  });
}
