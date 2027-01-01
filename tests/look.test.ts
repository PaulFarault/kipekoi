import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { CARDS, type Card, COLORS, isTooLight, paintedIcon } from "../src/ui/look.ts";

test("the colours to choose from are readable, and it is known of the others", () => {
  for (const color of [...Object.values(COLORS), "#000000"]) assert.ok(!isTooLight(color), color);
  for (const color of ["#ffffff", "#ffe600", "#00ff88"]) assert.ok(isTooLight(color), color);
});

test("the icon is painted with all the colours of each card", () => {
  const svg = readFileSync("src/icon.svg", "utf8");
  for (const [card, { face, edge }] of Object.entries(CARDS)) {
    const painted = paintedIcon(svg, card as Card);
    for (const color of [...face, ...edge])
      assert.ok(painted.includes(`stop-color="${color}"`), card);
  }
});
