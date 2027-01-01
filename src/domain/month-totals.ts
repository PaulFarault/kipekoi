import { type Cents, sum } from "./money.ts";

export interface Purchase {
  /** YYYY-MM-DD, with or without its time. */
  when: string;
  total: Cents;
  /** What it cost the user, or null: all of it, as far as is known. */
  cost: Cents | null;
}

export interface MonthTotal {
  /** YYYY-MM */
  month: string;
  total: Cents;
  cost: Cents;
  /** The oldest month displayed: the site may have more of it. */
  isPartial: boolean;
}

/** From the last month to the first one. */
export function monthTotals(purchases: Purchase[]): MonthTotal[] {
  const months = Map.groupBy(purchases, ({ when }) => when.slice(0, 7));
  return [...months]
    .sort(([a], [b]) => (a < b ? 1 : -1))
    .map(([month, list], i) => ({
      month,
      total: sum(list.map(({ total }) => total)),
      cost: sum(list.map(({ total, cost }) => cost ?? total)),
      isPartial: i === months.size - 1,
    }));
}
