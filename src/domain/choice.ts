import type { Assignment } from "./assignment.ts";
import type { Cents } from "./money.ts";
import type { ByName, Name, People } from "./people.ts";
import type { Ways } from "./ways.ts";

/**
 * - review: being sorted
 * - confirmed: ready, the expense is still to add to the Tricount
 * - done: the expense is in the Tricount, or there is none
 */
export type Status = "review" | "confirmed" | "done";
export const STATUSES: Status[] = ["review", "confirmed", "done"];

/** An expense of the Tricount as last read, by uuid of member: anybody may have changed it. */
export interface LiveExpense {
  title: string;
  total: Cents;
  /** YYYY-MM-DD */
  date: string;
  payer: string;
  category: string;
  /** Null if not understood. */
  shares: Record<string, Cents> | null;
  /** The names of those concerned, who may have left since. */
  names: Record<string, string>;
}

/** The expense of a receipt in the Tricount. */
export interface Entry {
  uuid: string;
  /** False from just before sending until it is known to be there. */
  sent: boolean;
  live?: LiveExpense;
  /** It may have been published in another Tricount. */
  unsure?: boolean;
}

/** What was decided for a receipt. What is usual isn't written. */
export interface Choice {
  /** That of the receipt. */
  id: string;
  status: Status;
  /** The title of the expense, or "" for the usual one. */
  note: string;
  /** Who some lines are for, by position. */
  decided: Record<number, Name[]>;
  ways?: Ways;
  /** The amounts chosen for the whole expense, instead of line by line. */
  whole?: ByName;
  payer?: Name;
  /** YYYY-MM-DD */
  date?: string;
  category?: string;
  /** Who each line is for, once confirmed: later changes of products don't matter. */
  final?: Record<number, People>;
  entry?: Entry;
  /** The uuids of its former expenses, from before it was reopened. */
  replaced?: string[];
  /** Somebody deleted its expense in the Tricount. */
  lost?: true;
  /** That of the receipt, in files: shows its state in the list even if it isn't here. */
  total?: Cents;
  /** What it cost the user, in files too, if something is shared. */
  cost?: Cents;
  /** Filed without being sorted: earlier versions could do that. */
  skipped?: true;
}

export const newChoice = (id: string): Choice => ({ id, status: "review", note: "", decided: {} });

/** To confirm a choice, everybody must be known. */
export function finalOf(people: Assignment): Record<number, People> {
  const entries = Object.entries(people).map(([position, names]) => {
    if (!names) throw new Error("Il reste des lignes à décider");
    return [position, names] as const;
  });
  return Object.fromEntries(entries);
}

/** To sort a receipt again. Its expense may be in the Tricount already. */
export function reopened({ final, skipped, entry, lost, ...choice }: Choice): Choice {
  return {
    ...choice,
    status: "review",
    ...(entry && { replaced: [...(choice.replaced ?? []), entry.uuid] }),
  };
}
