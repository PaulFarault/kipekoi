import { render } from "preact";
import type { Row } from "../intermarche/receipt-list.ts";
import { reviewAddress } from "../review-address.ts";
import styles from "./review-window.shadow.css";
import { shadowHost } from "./shadow.ts";

let opened: HTMLDialogElement | null = null; // one at a time

export function closeReviewWindow(): void {
  opened?.close();
}

/**
 * Opens the page where a receipt is sorted, over the site. The site can't read it: it is a page
 * of the extension.
 */
export function openReviewWindow(row: Row, onClose: () => void): void {
  closeReviewWindow();
  const { host, root } = shadowHost(styles);
  render(
    <dialog aria-label="Ventiler le ticket">
      <iframe title="Ventiler le ticket" allow="clipboard-write" src={reviewAddress(row)} />
      <button type="button" aria-label="Fermer" onClick={closeReviewWindow}>
        ✕
      </button>
    </dialog>,
    root,
  );
  const dialog = root.querySelector("dialog") as HTMLDialogElement;
  dialog.setAttribute("closedby", "any");
  dialog.addEventListener("close", () => {
    host.remove();
    if (opened === dialog) opened = null;
    onClose();
  });
  document.body.append(host);
  dialog.showModal();
  dialog.querySelector("iframe")?.focus();
  opened = dialog;
}
