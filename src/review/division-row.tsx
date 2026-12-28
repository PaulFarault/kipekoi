import type { ComponentChildren } from "preact";
import type { LineDivision } from "../domain/divide-lines.ts";
import { formatEuros } from "../domain/format.ts";
import type { ByName, Name } from "../domain/people.ts";
import { NumberField } from "./number-field.tsx";

interface Props<M extends string> {
  class?: string;
  name: ComponentChildren;
  /** The name as text, for screen readers. */
  label: string;
  amount: string;
  /** The ways to divide it. */
  modes: Partial<Record<M, string>>;
  mode: M;
  onMode(mode: M): void;
  everyone: Name[];
  /** Null if it can't be changed here: it depends on something else. */
  division: LineDivision | null;
  shares: ByName;
  onInclude(person: Name, isIn: boolean): void;
  onNumber(person: Name, n: number): void;
  /** What is wrong, or "". */
  note: string;
}

/** A line or the whole expense: how it is divided, and what each person pays. */
export function DivisionRow<M extends string>(props: Props<M>) {
  const { name, label, amount, modes, mode, onMode, everyone, note } = props;
  return (
    <li class={props.class}>
      <span class="name">{name}</span>
      <select
        aria-label={`${label}, comment répartir`}
        value={mode}
        onChange={(e) => onMode(e.currentTarget.value as M)}
      >
        {Object.entries(modes).map(([value, text]) => (
          <option key={value} value={value} selected={value === mode}>
            {text as string}
          </option>
        ))}
      </select>
      <span class="amount">{amount}</span>
      {everyone.map((person) => (
        <Person key={person} person={person} {...props} />
      ))}
      <p class="error" role="status">
        {note}
      </p>
    </li>
  );
}

type PersonProps = { person: Name } & Pick<
  Props<string>,
  "label" | "division" | "shares" | "onInclude" | "onNumber"
>;

/** A box to include them, and what can be typed. */
function Person({ person, label, division, shares, onInclude, onNumber }: PersonProps) {
  const cents = shares[person] ?? 0;
  const amount = <span class={cents ? "amount" : "amount soft"}>{formatEuros(cents)}</span>;
  if (!division) {
    return (
      <div class="person">
        <span>{person}</span>
        {amount}
      </div>
    );
  }
  const { mode, values } = division;
  const isIn = person in values;
  const field = mode !== "equal" && (
    <NumberField
      kind={mode}
      label={`${label}, ${mode === "parts" ? "parts" : "montant"} de ${person}`}
      value={values[person] ?? 0}
      isDisabled={!isIn}
      onType={(n) => onNumber(person, n)}
    />
  );
  return (
    <div class="person">
      <label>
        <input type="checkbox" checked={isIn} onChange={() => onInclude(person, !isIn)} />
        {person}
      </label>
      {mode === "amounts" ? (
        <span class="typed">
          {field}
          {" €"}
        </span>
      ) : (
        <>
          {field}
          {amount}
        </>
      )}
    </div>
  );
}
