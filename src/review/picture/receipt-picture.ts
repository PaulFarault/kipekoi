import type { Choice } from "../../domain/choice.ts";
import type { Division } from "../../domain/division.ts";
import type { Name } from "../../domain/people.ts";
import type { Receipt } from "../../domain/receipt.ts";
import { readOne, write } from "../../storage/database.ts";
import { type DrawnReceipt, drawReceipt } from "./read-pdf.ts";
import { redactedPicture } from "./redacted-picture.ts";

/** A receipt as printed, and what others will see of it. */
export class ReceiptPicture {
  /** The receipt as printed, once drawn. */
  drawn: DrawnReceipt | null = null;
  /** What others will see, once made. */
  preview: { url: string } | { error: string } | null = null;

  #receipt: Receipt;
  #drawing: Promise<DrawnReceipt> | null = null;
  #previewKey = ""; // what the preview depends on

  constructor(receipt: Receipt) {
    this.#receipt = receipt;
  }

  /** Draws it once, from its PDF. */
  draw(): Promise<DrawnReceipt> {
    this.#drawing ??= this.#drawFromPdf().catch((error) => {
      this.#drawing = null; // the PDF may be downloaded again
      throw error;
    });
    return this.#drawing;
  }

  async #drawFromPdf(): Promise<DrawnReceipt> {
    const pdf = await readOne("pdfs", this.#receipt.id);
    if (!pdf) throw new Error("le PDF n'est plus là");
    this.drawn = await drawReceipt(pdf);
    return this.drawn;
  }

  async make({ people }: Division, me: Name): Promise<Blob> {
    return redactedPicture(this.#receipt, await this.draw(), people, me);
  }

  /** The one of the expense: once it is confirmed, it replaces the PDF. */
  async keep(division: Division, me: Name): Promise<Blob> {
    const kept = await readOne("images", this.#receipt.id);
    if (kept) return kept;
    const picture = await this.make(division, me);
    await write(["images"], ({ images }) => {
      images.put(picture, this.#receipt.id);
    });
    return picture;
  }

  /** Without preview, until another one is needed. */
  clearPreview(): void {
    if (this.preview && "url" in this.preview) URL.revokeObjectURL(this.preview.url);
    this.preview = null;
    this.#previewKey = "";
  }

  /** Makes the preview again if something else is shared. Whether it changed. */
  async updatePreview({ status }: Choice, division: Division, me: Name): Promise<boolean> {
    const key = `${status === "review"} ${division.sharedLines.map(({ position }) => position)}`;
    if (this.#previewKey === key) return false;
    this.clearPreview();
    this.#previewKey = key;
    const preview = await this.#previewOf(
      status === "review" ? this.make(division, me) : this.keep(division, me),
    );
    if (this.#previewKey !== key) return false; // another one is needed meanwhile
    this.preview = preview;
    return true;
  }

  async #previewOf(picture: Promise<Blob>): Promise<ReceiptPicture["preview"]> {
    try {
      return { url: URL.createObjectURL(await picture) };
    } catch (error) {
      console.error(error);
      return { error: `Pas d'image : ${(error as Error).message}.` };
    }
  }
}
