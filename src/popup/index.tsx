/** What the icon opens: the way to the receipts, or to the settings if they are needed first. */
import { render } from "preact";
import { type AppState, isReady } from "../domain/app-state.ts";
import { formatList } from "../domain/format.ts";
import { isOnSite, isReceiptsTab, RECEIPTS_TAB } from "../intermarche/addresses.ts";
import { loadState } from "../storage/app-state.ts";
import { applyLook } from "../ui/apply-look.ts";

function Popup({ state }: { state: AppState | null }) {
  if (!state || !isReady(state)) {
    return (
      <main>
        <p>Connectez votre Tricount pour activer l'extension.</p>
        <button type="button" class="main" onClick={openSettings}>
          Connecter le Tricount
        </button>
      </main>
    );
  }
  return (
    <main>
      <h1>{state.tricount.title}</h1>
      <p>
        Vous êtes <strong>{state.me}</strong>, avec {formatList(state.others)}.
      </p>
      <button type="button" class="main" onClick={openReceipts}>
        Voir mes tickets
      </button>
      <button type="button" class="link" onClick={openSettings}>
        Réglages
      </button>
    </main>
  );
}

async function openSettings(): Promise<void> {
  await browser.runtime.openOptionsPage();
  window.close();
}

/** In this tab if it is on the site. */
async function openReceipts(): Promise<void> {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  if (!tab?.url || !isOnSite(tab.url)) await browser.tabs.create({ url: RECEIPTS_TAB });
  else if (!isReceiptsTab(tab.url)) await browser.tabs.update({ url: RECEIPTS_TAB });
  window.close();
}

await applyLook();
const state = await loadState().catch((error) => {
  console.error(error);
  return null;
});
render(<Popup state={state} />, document.body);
