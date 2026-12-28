import { useState } from "preact/hooks";

interface Props {
  kind: "parts" | "amounts";
  label: string;
  /** Parts, or cents. */
  value: number;
  isDisabled: boolean;
  /** Called at each key: 0 while what is typed isn't valid. */
  onType(value: number): void;
}

const KINDS = {
  parts: {
    pattern: /^\d{0,2}$/,
    read: (text: string) => Number(text),
    write: (value: number) => String(value),
    attributes: { type: "number", min: 0, max: 99, step: 1 },
  },
  amounts: {
    pattern: /^(?!\.$)\d{0,6}(\.\d{0,2})?$/,
    read: (text: string) => Math.round(Number(text) * 100),
    write: (cents: number) => (cents / 100).toLocaleString("fr-FR", { minimumFractionDigits: 2 }),
    attributes: { type: "text", inputMode: "decimal", autocomplete: "off" },
  },
} as const;

/** A number that stays as it is typed, unless it is changed from elsewhere. */
export function NumberField({ kind, label, value, isDisabled, onType }: Props) {
  const { pattern, read, write, attributes } = KINDS[kind];
  const numberIn = (text: string): number | null => {
    const plain = text.trim().replace(",", ".");
    return pattern.test(plain) ? read(plain) : null;
  };
  const [typed, setTyped] = useState<{ text: string; isValid: boolean } | null>(null);
  const isCurrent = typed && (typed.isValid ? numberIn(typed.text) : 0) === value;
  return (
    <input
      {...attributes}
      aria-label={label}
      aria-invalid={Boolean(isCurrent && !typed.isValid)}
      disabled={isDisabled}
      value={isCurrent ? typed.text : write(value)}
      onFocus={(e) => e.currentTarget.select()}
      onInput={({ currentTarget }) => {
        const text = currentTarget.value;
        // What can't be a number isn't given by the browser: it only tells that it isn't valid.
        const number = currentTarget.validity.valid ? numberIn(text) : null;
        setTyped({ text, isValid: number !== null });
        onType(number ?? 0);
      }}
    />
  );
}
