import assert from "node:assert/strict";
import test from "node:test";
import { monthTotals } from "../src/domain/month-totals.ts";

test("the receipts of each month add up, in full unless something was shared", () => {
  const purchase = (when: string, total: number, cost: number | null) => ({
    when,
    total,
    cost,
  });
  assert.deepEqual(
    monthTotals([
      purchase("2026-11-30T10:00", 500, null),
      purchase("2026-12-05T10:00", 1000, 400),
      purchase("2026-12-31T23:59", 250, null),
      purchase("2026-12-01T00:00", 300, 0),
    ]),
    [
      { month: "2026-12", total: 1550, cost: 650, isPartial: false },
      { month: "2026-11", total: 500, cost: 500, isPartial: true },
    ],
  );
  assert.deepEqual(monthTotals([]), []);
});
