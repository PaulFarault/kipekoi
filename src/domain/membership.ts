import type { AppState, Member, ReadyState, TricountInfo } from "./app-state.ts";
import type { Choice } from "./choice.ts";
import { type ByName, everyoneIn, type Name, setOf } from "./people.ts";

const isSameName = (a: string, b: string): boolean =>
  a.localeCompare(b, "fr", { sensitivity: "base" }) === 0;

/** Who is who among the members, by name: as already chosen, or else those named the same. */
export function matchMembers(
  names: Name[],
  members: Member[],
  chosen: Record<Name, string> = {},
): Record<Name, string> {
  const taken = new Set(names.map((name) => chosen[name]));
  const result: Record<Name, string> = {};
  for (const name of names) {
    const member =
      members.find(({ uuid }) => uuid === chosen[name]) ??
      members.find((m) => !taken.has(m.uuid) && isSameName(m.name, name));
    if (member) result[name] = member.uuid;
  }
  return result;
}

/** Which member the user is, from what is already set. */
export const memberOfUser = ({ me, tricount }: AppState, members: Member[]): string | undefined =>
  matchMembers([me], members, tricount?.members)[me];

/**
 * Uses this Tricount, the user being the member with this uuid. The people become its members:
 * those already set are recognised, so that the choices made follow them.
 */
export function withTricount(state: AppState, info: TricountInfo, uuid: string): ReadyState {
  const names = new Map(info.known.map((member) => [member.uuid, member.name.trim()]));
  const me = names.get(uuid);
  if (!me) throw new Error("Choisissez qui vous êtes");
  if (new Set(names.values()).size !== info.known.length) {
    throw new Error("Deux participants ont le même nom : renommez-en un dans Tricount");
  }

  const renamed = new Map<Name, Name>();
  if (state.me) {
    renamed.set(state.me, me);
    const before = matchMembers(everyoneIn(state), info.known, state.tricount?.members);
    for (const [name, member] of Object.entries(before))
      renamed.set(name, names.get(member) ?? name);
  }
  const isSameTricount = state.tricount?.link === info.link;
  const choices = [...state.choices.values()].map((choice) => {
    const next = renamedIn(choice, renamed);
    return isSameTricount ? next : unsureOf(next);
  });
  return {
    ...state,
    me,
    others: [...names.values()].filter((name) => name !== me),
    choices: new Map(choices.map((choice) => [choice.id, choice])),
    tricount: { ...info, members: Object.fromEntries([...names].map(([id, name]) => [name, id])) },
  };
}

/** In another Tricount, nothing says that an expense that isn't there was deleted. */
const unsureOf = (choice: Choice): Choice =>
  choice.entry?.sent
    ? { ...choice, entry: { uuid: choice.entry.uuid, sent: true, unsure: true } }
    : choice;

function renamedIn(choice: Choice, renamed: Map<Name, Name>): Choice {
  const rename = (name: Name) => renamed.get(name) ?? name;
  const renameSets = (sets: Record<number, Name[]>) =>
    mapValues(sets, (names) => setOf(names.map(rename)));
  const renameKeys = (values: ByName): ByName =>
    Object.fromEntries(Object.entries(values).map(([name, n]) => [rename(name), n]));
  const { ways, whole, payer, final } = choice;
  return {
    ...choice,
    decided: renameSets(choice.decided),
    ...(ways && { ways: mapValues(ways, (way) => ({ ...way, values: renameKeys(way.values) })) }),
    ...(whole && { whole: renameKeys(whole) }),
    ...(payer && { payer: rename(payer) }),
    ...(final && { final: renameSets(final) }),
  };
}

const mapValues = <T, U>(record: Record<number, T>, change: (value: T) => U): Record<number, U> =>
  Object.fromEntries(Object.entries(record).map(([key, value]) => [key, change(value)]));
