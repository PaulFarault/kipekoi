import { useEffect, useState } from "preact/hooks";
import { type AppState, isReady } from "../domain/app-state.ts";
import { loadState } from "../storage/app-state.ts";
import { LookSection } from "./look-section.tsx";
import { PdfSection } from "./pdf-section.tsx";
import { TransferSection } from "./transfer-section.tsx";
import { TricountSection } from "./tricount-section.tsx";

/** Until the Tricount is set, the extension does nothing on the site, and nothing else is shown. */
export function SettingsPage() {
  const [state, setState] = useState<AppState | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    loadState().then(setState, (failure) => {
      console.error(failure);
      setError(`Réglages illisibles : ${failure.message}.`);
    });
  }, []);
  return (
    <>
      <h1>Réglages</h1>
      {error && <p class="error">{error}</p>}
      {state && <TricountSection state={state} onSaved={setState} />}
      {state && isReady(state) && (
        <>
          <LookSection />
          <details class="advanced">
            <summary>Réglages avancés</summary>
            <PdfSection />
            <TransferSection onImported={setState} />
          </details>
        </>
      )}
    </>
  );
}
