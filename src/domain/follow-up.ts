import type { AppState, Member } from "./app-state.ts";
import type { Choice, LiveExpense, Status } from "./choice.ts";
import { divide } from "./division.ts";
import type { Expense } from "./expense.ts";
import { type Cents, sum } from "./money.ts";
import { type Receipt, whenOfId } from "./receipt.ts";

/** An expense read from the Tricount. */
export interface TricountEntry extends Omit<LiveExpense, "names"> {
  uuid: string;
}

/** The choices that change now that the Tricount was read again. */
export function followUp(
  choices: Iterable<Choice>,
  { members, entries }: { members: Member[]; entries: TricountEntry[] },
): Choice[] {
  const byUuid = new Map(entries.map((entry) => [entry.uuid, entry]));
  const changed: Choice[] = [];
  for (const choice of choices) {
    const { entry, lost: _, ...rest } = choice;
    if (!entry || choice.status === "review") continue;
    const found = byUuid.get(entry.uuid);
    if (found) {
      const { uuid, ...expense } = found;
      const live = { ...expense, names: namesOf(found, members) };
      const next: Choice = { ...rest, status: "done", entry: { uuid, sent: true, live } };
      const isNews =
        choice.status !== "done" || JSON.stringify(next.entry) !== JSON.stringify(entry);
      if (isNews) changed.push(next);
    } else if (entry.sent && !entry.unsure) {
      const replaced = [...(rest.replaced ?? []), entry.uuid];
      changed.push({ ...rest, status: "confirmed", lost: true, replaced });
    }
  }
  return changed;
}

function namesOf({ payer, shares }: TricountEntry, members: Member[]): Record<string, string> {
  const concerned = members.filter(({ uuid }) => uuid === payer || shares?.[uuid]);
  return Object.fromEntries(concerned.map(({ uuid, name }) => [uuid, name]));
}

/** Something in the Tricount that prevents publishing an expense, or to be asked about first. */
export type Obstacle = { error: string } | { question: string } | null;

export function obstacleTo(
  { uuid, replaced = [] }: { uuid: string; replaced?: string[] },
  expense: { total: Cents; when: string },
  entries: TricountEntry[],
): Obstacle {
  if (entries.some((entry) => replaced.includes(entry.uuid))) {
    return {
      error:
        "La dépense envoyée avant de rouvrir ce reçu est encore dans le Tricount : supprimez-la d'abord dans l'application",
    };
  }
  const date = expense.when.slice(0, 10);
  const twin = entries.find((e) => e.uuid !== uuid && e.total === expense.total && e.date === date);
  if (!twin) return null;
  return {
    question: `Une dépense du même montant, le même jour, est déjà dans le Tricount : « ${twin.title} ». Publier quand même ?`,
  };
}

/**
 * What a sorted receipt cost the user once the others have paid their shares: those of the
 * Tricount, if known. Null while it is being sorted, or if nothing is shared.
 */
export function costOf(receipt: Receipt, choice: Choice, state: AppState): Cents | null {
  if (choice.status === "review" || choice.skipped) return null;
  const division = divide(receipt, choice, state);
  if (!division.sharedLines.length) return null;
  return (
    liveCostOf(receipt.total, choice, state) ??
    receipt.total - sharesOfOthers(division.shares, state.me)
  );
}

/** The same from the Tricount only, or null if it doesn't tell. */
function liveCostOf(total: Cents, { entry }: Choice, { me, tricount }: AppState): Cents | null {
  const live = entry?.live?.shares;
  return live ? total - sharesOfOthers(live, tricount?.members[me]) : null;
}

/** What is known of a receipt, for the site's list. */
export interface KnownReceipt {
  /** YYYY-MM-DDTHH:MM:SS */
  when: string;
  total: Cents;
  status: Status;
  /** What it cost the user, once something is shared. */
  cost: Cents | null;
  /** False if only its choice is, from a file: it must be downloaded to be opened. */
  isHere: boolean;
}

export function knownReceipts(receipts: Receipt[], state: AppState): KnownReceipt[] {
  const here = new Set(receipts.map(({ id }) => id));
  const read = receipts.map((receipt) => {
    const choice = state.choices.get(receipt.id);
    return {
      when: receipt.when,
      total: receipt.total,
      status: choice?.status ?? "review",
      cost: choice ? costOf(receipt, choice, state) : null,
      isHere: true,
    };
  });
  const onlyChosen = [...state.choices.values()].flatMap((choice) => {
    const { id, total, status } = choice;
    const when = whenOfId(id);
    if (here.has(id) || !when || total === undefined) return [];
    const cost =
      status === "review" ? null : (liveCostOf(total, choice, state) ?? choice.cost ?? null);
    return [{ when, total, status, cost, isHere: false }];
  });
  return [...read, ...onlyChosen];
}

const sharesOfOthers = (shares: Expense["shares"], me: string | undefined): Cents =>
  sum(
    Object.entries(shares)
      .filter(([name]) => name !== me)
      .map(([, cents]) => cents),
  );
