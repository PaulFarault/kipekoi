import type { ReadyState } from "../domain/app-state.ts";
import type { Division } from "../domain/division.ts";
import { obstacleTo } from "../domain/follow-up.ts";
import type { ByName, Name } from "../domain/people.ts";
import { newTricountClient } from "../storage/tricount-client.ts";

export interface ExpenseToPublish {
  uuid: string;
  /** The uuids of the former expenses of this receipt. */
  replaced?: string[];
  title: string;
  category?: string;
  division: Division;
  picture: Blob;
}

/** What the user is told and asked meanwhile. */
export interface Dialogue {
  tell(progress: string): void;
  confirm(question: string): boolean;
}

const notMember = (names: string, verb: string) =>
  new Error(
    `${names} ${verb} dans le Tricount : utilisez « Changer de participant » dans les réglages de l'extension`,
  );

/**
 * Adds an expense to the Tricount. Safe to repeat with the same uuid: it isn't added twice.
 * False if the user gave up.
 */
export async function publishExpense(
  { uuid, replaced, title, category, division, picture }: ExpenseToPublish,
  { tricount }: ReadyState,
  { tell, confirm }: Dialogue,
): Promise<boolean> {
  const { total, shares, parts, payer, when } = division;
  const concerned = new Set([payer, ...Object.keys(shares)]);
  const unknown = [...concerned].filter((name) => !tricount.members[name]).sort();
  if (unknown.length) throw notMember(unknown.join(", "), "n'est pas");

  tell("Lecture du Tricount…");
  const client = newTricountClient();
  const current = await client.read(tricount.link);
  if (current.entries.some((entry) => entry.uuid === uuid)) return true;

  if (!current.isOpen) throw new Error("Ce Tricount est archivé");
  const isMember = (name: Name) =>
    current.members.some((member) => member.uuid === tricount.members[name]);
  const gone = [...concerned].find((name) => !isMember(name));
  if (gone) throw notMember(gone, "n'est plus");
  const obstacle = obstacleTo({ uuid, replaced }, { total, when }, current.entries);
  if (obstacle && "error" in obstacle) throw new Error(obstacle.error);
  if (obstacle && !confirm(obstacle.question)) return false;

  tell("Envoi au Tricount…");
  const byMember = (values: ByName) =>
    Object.fromEntries(Object.entries(values).map(([name, n]) => [tricount.members[name], n]));
  await client.add(
    current,
    {
      uuid,
      title,
      when,
      category,
      payer: tricount.members[payer],
      shares: byMember(shares),
      parts: parts && byMember(parts),
    },
    picture,
  );
  return true;
}
