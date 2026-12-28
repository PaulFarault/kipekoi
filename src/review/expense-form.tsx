import { categoryOf } from "../tricount/categories.ts";
import { PhotoButton } from "./photo-button.tsx";
import type { ScreenProps } from "./review.tsx";
import { run } from "./sheet.tsx";

/** What Tricount asks for, besides the amounts: category, title, picture, payer and date. */
export function ExpenseForm(props: ScreenProps) {
  const { model, onOpen } = props;
  const { emoji, name } = categoryOf(model.category);
  const categoryTitle = `Catégorie : ${name}`;
  const { payer } = model.division;
  return (
    <div class="expense form">
      <button
        type="button"
        class="square"
        title={categoryTitle}
        aria-label={categoryTitle}
        onClick={() => onOpen({ kind: "category" })}
      >
        {emoji}
      </button>
      <label>
        Titre
        <input
          value={model.title}
          maxLength={100}
          onChange={(e) => run(model, () => model.setTitle(e.currentTarget.value.trim()))}
        />
      </label>
      <PhotoButton {...props} />
      <div class="pair">
        <label>
          Payé par
          <select
            value={payer}
            onChange={(e) => {
              const { value } = e.currentTarget;
              run(model, () => model.set({ payer: value === model.state.me ? undefined : value }));
            }}
          >
            {model.everyone.map((person) => (
              <option key={person} value={person} selected={person === payer}>
                {person}
              </option>
            ))}
          </select>
        </label>
        <label>
          Quand
          <input
            type="date"
            required
            value={model.division.when.slice(0, 10)}
            onChange={(e) => {
              const date = e.currentTarget.value;
              run(model, () =>
                model.set({ date: date && date !== model.usualDate ? date : undefined }),
              );
            }}
          />
        </label>
      </div>
    </div>
  );
}
