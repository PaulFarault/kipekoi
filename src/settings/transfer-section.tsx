import { useRef } from "preact/hooks";
import type { AppState } from "../domain/app-state.ts";
import { exportChoices, importChoices } from "../domain/transfer.ts";
import { announceChange } from "../messages.ts";
import { loadState, saveState } from "../storage/app-state.ts";
import { TaskOutcome } from "./task-outcome.tsx";
import { useTask } from "./use-task.ts";

/** The choices, to and from a file. */
export function TransferSection({ onImported }: { onImported(state: AppState): void }) {
  const task = useTask();
  const field = useRef<HTMLInputElement>(null);

  const importFile = async (file: File) => {
    try {
      const { state, added, kept } = importChoices(
        await loadState(),
        JSON.parse(await file.text()),
      );
      await saveState(state);
      announceChange();
      onImported(state);
      const others = kept ? ` Déjà validés ici, donc inchangés : ${kept}.` : "";
      return `Choix repris pour ${added} ticket(s).${others}`;
    } catch (error) {
      throw new Error(`Rien n'a été importé : ${(error as Error).message}`);
    }
  };

  return (
    <section>
      <h2>Exporter</h2>
      <p>
        Vos choix restent dans ce navigateur, et disparaissent si vous désinstallez l'extension. Le
        fichier contient les articles partagés de chaque ticket, les produits connus et ce qui a été
        publié, mais pas le lien du Tricount.
      </p>
      <button type="button" onClick={() => task.run(saveFile)}>
        Exporter les choix
      </button>
      <button type="button" onClick={() => field.current?.click()}>
        Importer…
      </button>
      <input
        ref={field}
        type="file"
        accept=".json"
        hidden
        onChange={({ currentTarget }) => {
          const file = currentTarget.files?.[0];
          currentTarget.value = ""; // the same one can be chosen again
          if (file) task.run(() => importFile(file));
        }}
      />
      <TaskOutcome task={task} />
    </section>
  );
}

async function saveFile(): Promise<string> {
  const content = exportChoices(await loadState());
  const file = new Blob([JSON.stringify(content, null, 1)], { type: "application/json" });
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = `choix-courses-${new Date().toLocaleDateString("sv")}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return `Choix exportés pour ${content.choices.length} ticket(s).`;
}
