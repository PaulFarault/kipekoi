/** Amounts are whole cents everywhere, so that they add up exactly. */
export type Cents = number;

export const sum = (numbers: Iterable<number>): number => {
  let total = 0;
  for (const n of numbers) total += n;
  return total;
};
