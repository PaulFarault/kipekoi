import { useEffect, useState } from "preact/hooks";
import { askBackground } from "../messages.ts";
import { readSetting, writeSetting } from "../storage/settings.ts";
import { TaskOutcome } from "./task-outcome.tsx";
import { useTask } from "./use-task.ts";

/** Firefox only asks for it to those who want the files. */
const DOWNLOADS: browser.permissions.Permissions = { permissions: ["downloads"] };

export function AdvancedSection() {
  const task = useTask();
  const [isSaving, setSaving] = useState(false);
  useEffect(() => {
    Promise.all([readSetting("savePdfs"), browser.permissions.contains(DOWNLOADS)])
      .then(([isWanted, isAllowed]) => setSaving(Boolean(isWanted && isAllowed)))
      .catch(console.error);
  }, []);

  const stopSaving = async () => {
    setSaving(false);
    await writeSetting("savePdfs", false);
    await browser.permissions.remove(DOWNLOADS);
    return "Les PDF ne sont plus enregistrés. Ceux qui l'étaient déjà restent dans votre dossier.";
  };
  const startSaving = async () => {
    setSaving(true);
    // First, or Firefox doesn't see that it comes from a click.
    const isAllowed = await browser.permissions.request(DOWNLOADS);
    setSaving(isAllowed);
    await writeSetting("savePdfs", isAllowed);
    if (!isAllowed) throw new Error("Sans cette autorisation, Firefox n'enregistre pas les PDF");
    const count = await askBackground("savePdfs");
    return count
      ? `${count} PDF encore dans l'extension enregistré(s).`
      : "Les prochains tickets seront enregistrés.";
  };

  return (
    <section>
      <h2>Avancé</h2>
      <label class="check">
        <input
          type="checkbox"
          checked={isSaving}
          onChange={(e) => task.run(e.currentTarget.checked ? startSaving : stopSaving)}
        />
        {" Enregistrer les PDF dans Téléchargements"}
      </label>
      <p class="soft">
        Chaque ticket ventilé est copié dans le dossier « intermarche », par exemple pour une autre
        application. Sinon, l'extension efface le PDF une fois la dépense ajoutée au Tricount.
      </p>
      <TaskOutcome task={task} />
    </section>
  );
}
