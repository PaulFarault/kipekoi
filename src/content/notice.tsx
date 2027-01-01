import { render } from "preact";
import { SiteError } from "../intermarche/download-receipts.ts";
import styles from "./notice.shadow.css";
import { shadowHost } from "./shadow.ts";

let shown: HTMLElement | null = null; // one at a time

export function hideNotice(): void {
  shown?.remove();
  shown = null;
}

/** Tells what went wrong, until it is closed. */
export function showError(error: Error, color: string): void {
  hideNotice();
  const { host, root } = shadowHost(styles);
  const isForUser = error instanceof SiteError;
  render(
    <div class="notice" role="alert">
      <p>{isForUser ? error.message : `Erreur : ${error.message}`}</p>
      <span>
        <button type="button" onClick={hideNotice}>
          Fermer
        </button>
        {isForUser && error.canReload && (
          <button type="button" class="main" onClick={() => location.reload()}>
            Recharger la page
          </button>
        )}
      </span>
    </div>,
    root,
  );
  host.style.setProperty("--main", color);
  host.popover = "manual"; // above the site, whatever it does
  document.body.append(host);
  host.showPopover();
  shown = host;
}
