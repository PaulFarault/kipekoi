import { useRef, useState } from "preact/hooks";
import type { AppState } from "../domain/app-state.ts";
import { exportChoices, importChoices, replaceChoices } from "../domain/transfer.ts";
import { announceChange } from "../messages.ts";
import { loadState, replaceState, saveState } from "../storage/app-state.ts";
import { readAll } from "../storage/database.ts";
import { TaskOutcome } from "./task-outcome.tsx";
import { useTask } from "./use-task.ts";

const REPLACE_QUESTION =
  "Tous vos choix et produits actuels seront effacés, puis remplacés par ceux du fichier. Les dépenses déjà dans le Tricount y restent. Continuer ?";

/** The choices, to and from a file. */
export function TransferSection({ onImported }: { onImported(state: AppState): void }) {
  const task = useTask();
  const field = useRef<HTMLInputElement>(null);
  const [isReplacing, setReplacing] = useState(false);

  const importFile = async (file: File) => {
    try {
      const here = await loadState();
      const content = JSON.parse(await file.text());
      const { state, added, kept } = isReplacing
        ? replaceChoices(here, content, await readAll("receipts"))
        : importChoices(here, content);
      if (isReplacing && !confirm(REPLACE_QUESTION)) return "Rien n'a été changé.";
      await (isReplacing ? replaceState(state) : saveState(state));
      setReplacing(false);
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
      <h2>Sauvegarde</h2>
      <p>
        Vos choix restent dans ce navigateur, et disparaissent si vous désinstallez l'extension. Le
        fichier contient, pour chaque ticket trié, sa date, son total, ce qu'il vous a coûté, les
        articles partagés et ce qui a été publié, ainsi que vos groupes et les articles modifiés. Il
        ne contient ni les tickets, ni votre carte de fidélité, ni le lien du Tricount.
      </p>
      <button type="button" onClick={() => task.run(saveFile)}>
        Exporter les choix
      </button>
      <button type="button" onClick={() => field.current?.click()}>
        Importer…
      </button>
      <label class="check">
        <input
          type="checkbox"
          checked={isReplacing}
          onChange={(e) => setReplacing(e.currentTarget.checked)}
        />
        {" À l'import, remplacer tous mes choix actuels"}
      </label>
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
  const content = exportChoices(...(await Promise.all([loadState(), readAll("receipts")])));
  const file = new Blob([JSON.stringify(content, null, 1)], { type: "application/json" });
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = `choix-courses-${new Date().toLocaleDateString("sv")}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return `Choix exportés pour ${content.choices.length} ticket(s).`;
}
