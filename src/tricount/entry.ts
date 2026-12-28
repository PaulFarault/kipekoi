import type { TricountEntry } from "../domain/follow-up.ts";
import { type Cents, sum } from "../domain/money.ts";
import { categoryOf, USUAL_CATEGORY } from "./categories.ts";

/** By uuid of member. */
type ByMember = Record<string, number>;

export interface NewExpense {
  uuid: string;
  title: string;
  /** YYYY-MM-DDTHH:MM:SS */
  when: string;
  payer: string;
  shares: ByMember;
  /** If it is divided so: it can then be changed in the same way in Tricount, which keeps these amounts. */
  parts?: ByMember | null;
  category?: string;
}

interface Amount {
  value: string;
  currency: string;
}
interface Membership {
  uuid: string;
}
/** An expense as Tricount gives it. */
export interface RawEntry {
  uuid: string;
  status: string;
  description: string;
  date: string;
  category: string;
  category_custom?: string;
  amount: Amount;
  membership_owned?: Membership | Record<string, Membership>;
  allocations?: {
    membership_uuid?: string;
    membership?: Membership | Record<string, Membership>;
    amount?: Amount;
  }[];
}

export const printedAmount = (cents: Cents): string => {
  const digits = String(Math.abs(cents)).padStart(3, "0");
  return `${cents < 0 ? "-" : ""}${digits.slice(0, -2)}.${digits.slice(-2)}`;
};
const centsOf = (amount: Amount | undefined): Cents => Math.round(Number(amount?.value) * 100);

interface EntryRequest {
  uuid: string;
  description: string;
  amount: Amount;
  membership_uuid_owner: string;
  allocations: {
    membership_uuid: string;
    amount: Amount;
    type: "AMOUNT" | "RATIO";
    share_ratio?: number;
  }[];
  type_transaction: "NORMAL";
  status: "ACTIVE";
  category: string;
  category_custom?: string;
  /** YYYY-MM-DD HH:MM:SS.000000 */
  date: string;
  attachment?: { id: number }[];
}

/** The request that adds an expense. Tricount counts expenses as negative. */
export function entryRequest(
  { uuid, title, when, payer, shares, parts, category = USUAL_CATEGORY }: NewExpense,
  { currency, attachment }: { currency: string; attachment?: number | null },
): EntryRequest {
  const concerned = Object.entries(shares).filter(([, cents]) => cents !== 0);
  if (!concerned.length || concerned.some(([, cents]) => cents < 0))
    throw new Error("parts incorrectes");
  const amountOf = (cents: Cents): Amount => ({ value: printedAmount(-cents), currency });
  const isInParts = parts && concerned.every(([member]) => parts[member] > 0);
  return {
    uuid,
    description: title,
    amount: amountOf(sum(concerned.map(([, cents]) => cents))),
    membership_uuid_owner: payer,
    allocations: concerned.map(([member, cents]) => ({
      membership_uuid: member,
      amount: amountOf(cents),
      ...(isInParts ? { type: "RATIO", share_ratio: parts[member] } : { type: "AMOUNT" }),
    })),
    type_transaction: "NORMAL",
    status: "ACTIVE",
    ...(categoryOf(category).isCustom
      ? { category: "OTHER", category_custom: category }
      : { category }),
    date: `${when.replace("T", " ")}.000000`,
    ...(attachment && { attachment: [{ id: attachment }] }),
  };
}

export function readEntry(raw: RawEntry): TricountEntry {
  const isCustom = raw.category === "OTHER" && raw.category_custom;
  return {
    uuid: raw.uuid,
    title: raw.description,
    date: raw.date.slice(0, 10),
    total: -centsOf(raw.amount),
    payer: memberUuid(raw.membership_owned) ?? "",
    category: isCustom ? (raw.category_custom as string) : raw.category,
    shares: sharesOf(raw),
  };
}

/** How an expense is divided, or null if it isn't understood. */
function sharesOf({ amount, allocations = [] }: RawEntry): ByMember | null {
  const shares: ByMember = {};
  for (const allocation of allocations) {
    const member = allocation.membership_uuid ?? memberUuid(allocation.membership);
    const cents = -centsOf(allocation.amount);
    if (!member || !Number.isSafeInteger(cents)) return null;
    if (cents) shares[member] = (shares[member] ?? 0) + cents;
  }
  const isComplete = sum(Object.values(shares)) === -centsOf(amount);
  return isComplete && Object.keys(shares).length ? shares : null;
}

/** Members come alone, or in an object named after their kind. */
function memberUuid(membership: RawEntry["membership_owned"]): string | undefined {
  if (!membership) return undefined;
  if (typeof membership.uuid === "string") return membership.uuid;
  return Object.values(membership as Record<string, Membership>)[0]?.uuid;
}
