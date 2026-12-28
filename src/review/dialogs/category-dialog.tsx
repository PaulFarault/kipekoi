import { useState } from "preact/hooks";
import {
  CATEGORIES,
  categoryOf,
  customCategory,
  isEmoji,
  USUAL_CATEGORY,
} from "../../tricount/categories.ts";
import { Dialog } from "../../ui/dialog.tsx";
import type { ReviewModel } from "../review-model.ts";
import { run } from "../sheet.tsx";

export function CategoryDialog({ model, onClose }: { model: ReviewModel; onClose(): void }) {
  const current = categoryOf(model.category);
  const [emoji, setEmoji] = useState(current.isCustom ? current.emoji : "");
  const [name, setName] = useState(current.isCustom ? current.name : "");
  const choose = (category: string) => {
    onClose();
    run(model, () => model.set({ category: category === USUAL_CATEGORY ? undefined : category }));
  };
  return (
    <Dialog title="Catégorie de la dépense" onClose={onClose}>
      <h1>Catégorie de la dépense</h1>
      <div id="categories">
        {Object.entries(CATEGORIES).map(([key, category]) => (
          <button
            key={key}
            type="button"
            aria-pressed={key === model.category}
            onClick={() => choose(key)}
          >
            <span class="emoji">{category.emoji}</span>
            {category.name}
          </button>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) choose(customCategory(name.trim(), emoji.trim()));
        }}
      >
        <h2>Un autre émoji</h2>
        <div class="other">
          <label>
            Émoji
            <input
              maxLength={16}
              autocomplete="off"
              required
              value={emoji}
              onInput={({ currentTarget }) => {
                setEmoji(currentTarget.value);
                currentTarget.setCustomValidity(
                  isEmoji(currentTarget.value.trim()) ? "" : "Un seul émoji.",
                );
              }}
            />
          </label>
          <label>
            Nom
            <input
              maxLength={40}
              autocomplete="off"
              required
              value={name}
              onInput={(e) => setName(e.currentTarget.value)}
            />
          </label>
          <button type="submit">Choisir</button>
        </div>
      </form>
      <div class="actions">
        <button type="button" onClick={onClose}>
          Annuler
        </button>
      </div>
    </Dialog>
  );
}
