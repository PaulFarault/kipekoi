import { useState } from "preact/hooks";
import type { Rule } from "../domain/products/rules.ts";

const NEW = "new";

interface Props {
  /** The name of the product. */
  name: string;
  /** That of its group, if it has one. */
  rule: Rule | null;
  rules: Rule[];
  onChange(rule: Rule): void;
  /** To put it in a new one, if that can be done here. */
  onCreate?(): void;
}

/** The group of a product, to change it. */
export function GroupSelect({ name, rule, rules, onChange, onCreate }: Props) {
  // All of them only once they may be needed: there may be hundreds of lists.
  const [isReady, setReady] = useState(false);
  const shown = isReady ? rules.toSorted((a, b) => a.name.localeCompare(b.name, "fr")) : [];
  return (
    <select
      class={rule ? "group" : "group none"}
      aria-label={`Groupe de ${name}`}
      title={rule ? "Changer de groupe" : "Ajouter à un groupe"}
      value={rule?.id ?? ""}
      onPointerEnter={() => setReady(true)}
      onFocus={() => setReady(true)}
      onChange={(e) => {
        const { value } = e.currentTarget;
        e.currentTarget.value = rule?.id ?? ""; // until it is saved
        const chosen = rules.find(({ id }) => id === value);
        if (chosen) onChange(chosen);
        else if (value === NEW) onCreate?.();
      }}
    >
      {!rule && (
        <option value="" hidden>
          Aucun groupe
        </option>
      )}
      {!isReady && rule && <option value={rule.id}>{rule.name}</option>}
      {shown.map((other) => (
        <option key={other.id} value={other.id}>
          {other.name}
        </option>
      ))}
      {isReady && onCreate && <hr />}
      {isReady && onCreate && <option value={NEW}>Nouveau groupe…</option>}
    </select>
  );
}
