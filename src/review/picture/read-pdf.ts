import * as pdfjs from "pdfjs-dist";
import { parseReceipt } from "../../domain/parse-receipt.ts";
import type { Receipt } from "../../domain/receipt.ts";
import type { PageLayout } from "./bars.ts";
import { inkOf } from "./ink.ts";
import { cutWhereBlank, SCALE, stripsOf } from "./row-strips.ts";
import { type TextPiece, type TextRow, textRows } from "./text-rows.ts";

pdfjs.GlobalWorkerOptions.workerSrc = "pdfjs/pdf.worker.min.mjs";

/** The whole receipt as a picture, only kept while it is open. */
export interface DrawnReceipt extends PageLayout {
  canvas: HTMLCanvasElement;
  /** The text of each row. */
  texts: string[];
}

export const readReceipt = (pdf: ArrayBuffer): Promise<Receipt> =>
  withPage(pdf, async (_, rows) => parseReceipt(rows.map(({ text }) => text)));

export const drawReceipt = (pdf: ArrayBuffer): Promise<DrawnReceipt> =>
  withPage(pdf, async (page, rows) => {
    const viewport = page.getViewport({ scale: SCALE });
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    await page.render({ canvas, viewport }).promise;
    const ink = inkOf(canvas);
    return {
      canvas,
      ...ink,
      height: canvas.height,
      strips: cutWhereBlank(stripsOf(rows, viewport.height / SCALE), ink.isBlank),
      texts: rows.map(({ text }) => text),
      characters: rows.map((row) =>
        row.characters.map(([left, right]) => [left * SCALE, right * SCALE]),
      ),
    };
  });

async function withPage<T>(
  pdf: ArrayBuffer,
  use: (page: pdfjs.PDFPageProxy, rows: TextRow[]) => Promise<T>,
): Promise<T> {
  const task = pdfjs.getDocument({ data: new Uint8Array(pdf.slice(0)) }); // a copy: pdf.js empties it
  try {
    const document = await task.promise;
    if (document.numPages !== 1) throw new Error("une seule page attendue");
    const page = await document.getPage(1);
    const { items } = await page.getTextContent();
    const pieces = items.filter((item): item is typeof item & TextPiece => "str" in item);
    return await use(page, textRows(pieces));
  } finally {
    await task.destroy();
  }
}
