import { useState } from "preact/hooks";
import { wordsOf } from "../domain/products/rules.ts";

interface Props {
  words: string[];
  onChange(words: string[]): void;
}

/** The words of a group, each to remove, and a field to add others. */
export function WordsField({ words, onChange }: Props) {
  const [typed, setTyped] = useState("");
  const add = (text: string) => {
    setTyped("");
    const all = [...new Set([...words, ...wordsOf(text)])];
    if (all.length > words.length) onChange(all);
  };
  return (
    <div class="words-field">
      {words.map((word) => (
        <span key={word} class="word">
          {word}
          <button
            type="button"
            aria-label={`Retirer ${word}`}
            onClick={() => onChange(words.filter((other) => other !== word))}
          >
            ×
          </button>
        </span>
      ))}
      <input
        aria-label="Ajouter un mot"
        placeholder="Ajouter un mot"
        maxLength={80}
        autocomplete="off"
        spellcheck={false}
        value={typed}
        onInput={(e) => {
          const { value } = e.currentTarget;
          if (/[,;]/.test(value)) add(value);
          else setTyped(value);
        }}
        onKeyDown={(e) => {
          const { value } = e.currentTarget;
          if (e.key !== "Enter" || e.isComposing || !value.trim()) return;
          e.preventDefault(); // adds the word, and waits for another one
          add(value);
        }}
        onBlur={() => typed.trim() && add(typed)}
      />
    </div>
  );
}
