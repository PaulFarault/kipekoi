import { Dialog } from "../../ui/dialog.tsx";
import type { ReviewModel } from "../review-model.ts";

export function PhotoDialog({ model, onClose }: { model: ReviewModel; onClose(): void }) {
  const { preview } = model.picture;
  const url = preview && "url" in preview ? preview.url : null;
  return (
    <Dialog id="photo" title="Photo jointe" isLight onClose={onClose}>
      <header>
        <h1>Photo jointe</h1>
        {url && (
          <a class="button" href={url} download={`courses-${model.usualDate}.jpg`}>
            Enregistrer
          </a>
        )}
        <button type="button" autofocus onClick={onClose}>
          Fermer
        </button>
      </header>
      <div id="preview">
        {url && <img src={url} alt="Reçu où le reste est biffé" />}
        {preview && "error" in preview && <p class="error">{preview.error}</p>}
      </div>
    </Dialog>
  );
}
