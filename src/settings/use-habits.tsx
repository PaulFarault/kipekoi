import { useEffect, useId, useMemo, useState } from "preact/hooks";
import { type CatalogProduct, catalogOf, type Sales, salesOf } from "../domain/products/catalog.ts";
import { type Habits, habitsFrom } from "../domain/products/habits.ts";
import { tokensOf } from "../domain/products/rules.ts";
import { announceChange } from "../messages.ts";
import { changeHabits, loadState } from "../storage/app-state.ts";
import { readAll } from "../storage/database.ts";

/** What was just done, and how to cancel it. */
export interface Done {
  name: string;
  text: string;
  undo(habits: Habits): Partial<Habits>;
  link?: { text: string; onClick(): void };
}

export interface HabitsInUse {
  habits: Habits;
  products: CatalogProduct[];
  /** Saves a change to what is named. `done` is told then. Resolves with whether it was saved. */
  change(name: string, edit: (all: Habits) => Partial<Habits>, done?: Done): Promise<boolean>;
  done: Done | null;
  error: string;
}

/** What is usually shared, for a page that changes it. Read again each time it is shown. */
export function useHabits(isShown: boolean): HabitsInUse {
  const [habits, setHabits] = useState<Habits>(() => habitsFrom({}));
  const [sales, setSales] = useState<Sales>(new Map());
  const [error, setError] = useState("");
  const [done, setDone] = useState<Done | null>(null);

  const load = async () => {
    const [{ rules, products }, receipts] = await Promise.all([loadState(), readAll("receipts")]);
    setHabits({ rules, products });
    setSales(salesOf(receipts));
  };
  useEffect(() => {
    if (!isShown) return;
    setDone(null);
    const reload = () => {
      if (document.hidden) return;
      load().catch((failure) => {
        console.error(failure);
        setError(`Articles et groupes illisibles : ${failure.message}.`);
      });
    };
    reload();
    // Receipts may have been sorted in another tab.
    document.addEventListener("visibilitychange", reload);
    return () => document.removeEventListener("visibilitychange", reload);
  }, [isShown]);

  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(() => setDone(null), 8000);
    return () => clearTimeout(timer);
  }, [done]);

  const change: HabitsInUse["change"] = async (name, edit, next) => {
    setError("");
    setDone(null);
    try {
      setHabits(await changeHabits(edit));
      setDone(next ?? null);
      announceChange();
      return true;
    } catch (failure) {
      console.error(failure);
      setError(`« ${name} » n'a pas pu être modifié : ${(failure as Error).message}.`);
      return false;
    }
  };
  const products = useMemo(() => catalogOf(habits, sales), [habits, sales]);
  return { habits, products, change, done, error };
}

/** What went wrong, or was just done. */
export function Outcome({ done, error, change }: HabitsInUse) {
  return (
    <>
      <p class="error toast" role="alert">
        {error}
      </p>
      <div role="status">
        {done && (
          <p key={done.text} class="toast">
            {done.text}
            <button type="button" class="link" onClick={() => change(done.name, done.undo)}>
              Annuler
            </button>
            {done.link && (
              <button type="button" class="link" onClick={done.link.onClick}>
                {done.link.text}
              </button>
            )}
          </p>
        )}
      </div>
    </>
  );
}

interface SearchProps {
  text: string;
  value: string;
  onInput(value: string): void;
}

export const SearchField = ({ text, value, onInput }: SearchProps) => (
  <input
    class="search"
    type="search"
    placeholder={text}
    aria-label={text}
    autocomplete="off"
    spellcheck={false}
    value={value}
    onInput={(e) => onInput(e.currentTarget.value)}
  />
);

interface FiltersProps {
  /** The column they are about. */
  title: string;
  /** Each with how many it lets through. */
  filters: [name: string, count: number][];
  chosen: number;
  onChoose(i: number): void;
}

export function Filters({ title, filters, chosen, onChoose }: FiltersProps) {
  const id = useId();
  return (
    <fieldset class="filters" aria-labelledby={id}>
      <span id={id} class="soft">
        {title}
      </span>
      <div>
        {filters.map(([name, count], i) => (
          <button key={name} type="button" aria-pressed={i === chosen} onClick={() => onChoose(i)}>
            {name} <span>{count}</span>
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** Whether all the words searched for are in a text, even in part. */
export function finderOf(search: string): (text: string) => boolean {
  const words = tokensOf(search);
  return (text) => {
    const plain = tokensOf(text).join(" ");
    return words.every((word) => plain.includes(word));
  };
}
