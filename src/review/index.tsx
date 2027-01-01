/**
 * The page where one receipt is sorted, in a window over the site. Everything stays in this
 * browser, except the expenses published in the Tricount, one at a time and only when asked.
 */
import { render } from "preact";
import { askBackground } from "../messages.ts";
import { rowOfAddress } from "../review-address.ts";
import { applyLook } from "../ui/apply-look.ts";
import { openReceipt } from "./open-receipt.ts";
import { Review } from "./review.tsx";
import { ReviewModel } from "./review-model.ts";

async function start(): Promise<void> {
  // Only over Intermarché: another site could make people click without knowing.
  if (!(await askBackground("isOverSite"))) return;
  await applyLook();
  const row = rowOfAddress(location.search);
  const { receipt, state, notice } = await openReceipt(row, showProgress);
  if (receipt && state)
    render(<Review model={new ReviewModel(row, receipt, state, notice)} />, document.body);
  else showNotice(notice);
}

/** Only worth telling when there are several: one is read at once. */
function showProgress(current: number, count: number): void {
  if (count > 1) showNotice(`Lecture des tickets… ${current} sur ${count}`);
}

const showNotice = (notice: string) =>
  render(
    <p id="status" role="status">
      {notice}
    </p>,
    document.body,
  );

addEventListener("keydown", ({ key }) => {
  if (key === "Escape" && !document.querySelector("dialog[open]")) askBackground("closeWindow");
});
start().catch((error) => {
  console.error(error);
  showNotice(`Erreur : ${error.message}`);
});
