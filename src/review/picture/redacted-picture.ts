import type { Assignment } from "../../domain/assignment.ts";
import type { Name } from "../../domain/people.ts";
import type { Receipt } from "../../domain/receipt.ts";
import { redact } from "../../domain/redaction.ts";
import { barsOf } from "./bars.ts";
import { contextOf } from "./ink.ts";
import type { DrawnReceipt } from "./read-pdf.ts";

const QUALITY = 0.85;

/**
 * The picture to share: a JPEG where what is personal is covered. It holds only pixels, and
 * nothing of what is under the bars. Throws rather than showing too much.
 */
export async function redactedPicture(
  receipt: Receipt,
  drawn: DrawnReceipt,
  people: Assignment,
  me: Name,
): Promise<Blob> {
  const redaction = redact(receipt, people, me);
  // Where to cover is known from these rows.
  const isSame =
    drawn.texts.length === receipt.rows.length &&
    drawn.texts.every((text, i) => text === receipt.rows[i]);
  if (!isSame) throw new Error("ticket lu autrement que la première fois");

  const canvas = document.createElement("canvas");
  canvas.width = drawn.canvas.width;
  canvas.height = drawn.canvas.height;
  const context = contextOf(canvas);
  context.drawImage(drawn.canvas, 0, 0);
  context.fillStyle = "#000";
  for (const { left, top, right, bottom } of barsOf(drawn, redaction)) {
    const x = Math.floor(left);
    context.fillRect(x, top, Math.ceil(right) - x, bottom - top);
  }
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("image impossible à créer"))),
      "image/jpeg",
      QUALITY,
    );
  });
}
