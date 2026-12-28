import type { Cents } from "../domain/money.ts";
import type { ByName, Name } from "../domain/people.ts";
import type { ReviewModel } from "./review-model.ts";

interface PublishedExpense {
  title: string;
  category: string;
  total: Cents;
  payer: Name;
  /** Local date, with a time. */
  when: string;
  shares: ByName;
  /** The parts of each person, unless all have the same. */
  unevenParts: ByName | null;
  /** Whether its amounts were changed since it was sent. */
  isChanged: boolean;
}

/** The expense as it is in the Tricount, if that is known, or else as it was sent. */
export function publishedExpense({
  choice,
  division,
  state,
  title,
  category,
}: ReviewModel): PublishedExpense {
  const live = choice.entry?.live;
  if (!live) {
    const { total, payer, when, shares, parts } = division;
    return {
      title,
      category,
      total,
      payer,
      when,
      shares,
      unevenParts: uneven(parts),
      isChanged: false,
    };
  }
  const { members } = state.tricount;
  const nameOf = (uuid: string): Name =>
    Object.keys(members).find((name) => members[name] === uuid) ?? live.names[uuid] ?? "?";
  const shares = live.shares
    ? Object.fromEntries(Object.entries(live.shares).map(([uuid, cents]) => [nameOf(uuid), cents]))
    : division.shares;
  const isChanged = live.total !== division.total || !areClose(shares, division.shares);
  return {
    title: live.title,
    category: live.category,
    total: live.total,
    payer: live.payer ? nameOf(live.payer) : division.payer,
    when: `${live.date}T12:00:00`,
    shares,
    unevenParts: isChanged ? null : uneven(division.parts),
    isChanged,
  };
}

const uneven = (parts: ByName | null): ByName | null =>
  parts && new Set(Object.values(parts)).size > 1 ? parts : null;

/** Tricount may put the last cent on somebody else. */
const areClose = (a: ByName, b: ByName): boolean =>
  Object.keys({ ...a, ...b }).every((name) => Math.abs((a[name] ?? 0) - (b[name] ?? 0)) <= 1);
