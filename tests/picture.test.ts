import assert from "node:assert/strict";
import test from "node:test";
import { type Box, barsOf, type PageLayout } from "../src/review/picture/bars.ts";
import { type CutStrip, cutWhereBlank, stripsOf } from "../src/review/picture/row-strips.ts";
import { type Extent, textRows } from "../src/review/picture/text-rows.ts";

const piece = (str: string, x: number, y: number) => ({
  str,
  transform: [10, 0, 0, 10, x, y],
  height: 10,
  width: str.length * 6,
});

test("pieces on the same line make one row, left to right, rows from top to bottom", () => {
  const rows = textRows([
    piece("1,25 EUR A", 200, 80),
    piece("TOTAL", 0, 60),
    piece("LAIT", 0, 80.5),
    piece(" ", 0, 70),
  ]);
  assert.deepEqual(
    rows.map(({ text }) => text),
    [`LAIT${" ".repeat(29)}1,25 EUR A`, "TOTAL"],
  );
});

test("pieces that touch are not separated", () => {
  assert.equal(textRows([piece("PA", 0, 80), piece("IN", 12, 80)])[0].text, "PAIN");
});

test("the place of each character is known", () => {
  const [{ text, characters }] = textRows([piece(" AB", 0, 80), piece("CD", 60, 80)]);
  assert.equal(text.length, characters.length);
  assert.deepEqual(characters.slice(0, 2), [
    [6, 12],
    [12, 18],
  ]);
  assert.deepEqual(characters[text.indexOf("D")], [66, 72]);
  // The spaces between them fill the gap.
  assert.deepEqual([characters[2][0], characters[text.indexOf("C") - 1][1]], [18, 60]);
});

test("rows never overlap in the picture", () => {
  const rows = [90, 80, 40].map((y) => ({ y, size: 10 }));
  const strips = stripsOf(rows, 100);
  assert.ok(strips[1].top >= strips[0].bottom);
  assert.ok(strips[2].top > strips[1].bottom);
});

test("an accent that crosses the cut moves it above", () => {
  const strips = [
    { top: 0, bottom: 10 },
    { top: 10, bottom: 20 },
  ];
  assert.deepEqual(
    cutWhereBlank(strips, (y) => y < 9 || y > 11),
    [
      { top: 0, bottom: 8, stuck: [] },
      { top: 8, bottom: 20, stuck: [] },
    ],
  );
});

test("rows that can't be told apart are marked, the others are not", () => {
  const strips = [
    { top: 0, bottom: 10 },
    { top: 10, bottom: 20 },
    { top: 30, bottom: 40 },
  ];
  const cut = cutWhereBlank(strips, (y) => y < 3 || y > 14);
  assert.deepEqual(
    cut.map(({ stuck }) => stuck),
    [["bottom"], ["top"], []],
  );
});

/** Three rows of 10 characters of 6 pixels, from the left 20, each 10 pixels high every 20. */
const pageWith = (values: Partial<PageLayout> = {}): PageLayout => ({
  height: 200,
  strips: [0, 20, 40].map((top): CutStrip => ({ top, bottom: top + 10, stuck: [] })),
  characters: [0, 1, 2].map(() =>
    Array.from({ length: 10 }, (_, i): Extent => [20 + i * 6, 26 + i * 6]),
  ),
  isBlank: () => false,
  inkBox: () => null,
  ...values,
});

test("a row is covered from its first to its last character, or only some of them", () => {
  const bar = { left: 16, top: 20, right: 84, bottom: 30 };
  assert.deepEqual(barsOf(pageWith(), new Map([[1, null]])), [bar]);
  assert.deepEqual(barsOf(pageWith(), new Map([[1, [7, 10]]])), [{ ...bar, left: 58 }]);
  assert.deepEqual(barsOf(pageWith(), new Map()), []);
});

test("whole rows have the same width, more if something is printed further", () => {
  const { characters } = pageWith();
  const page = pageWith({
    characters: characters.with(0, characters[0].slice(0, 3)),
    inkBox: (top) => (top === 40 ? { left: 5, right: 90, top: 41, bottom: 49 } : null),
  });
  const all = new Map([0, 1, 2].map((row) => [row, null]));
  assert.deepEqual(
    barsOf(page, all).map(({ left, right }) => [left, right]),
    [
      [16, 84],
      [16, 84],
      [1, 94],
    ],
  );
});

test("bars are apart where nothing is printed", () => {
  const page = pageWith({ isBlank: (y) => y < 22 || y >= 29 });
  const [{ top, bottom }] = barsOf(page, new Map([[1, null]]));
  assert.deepEqual([top, bottom], [22, 29]);
});

test("what is drawn next to a hidden row is covered, not the bar code further down", () => {
  const barCode: Box = { left: 30, right: 60, top: 60, bottom: 150 };
  const accent: Box = { left: 30, right: 33, top: 11, bottom: 14 };
  const inkBox = (top: number, bottom: number) =>
    bottom === 200 ? barCode : top === 10 ? accent : null;
  assert.deepEqual(barsOf(pageWith({ inkBox }), new Map()), []);
  assert.deepEqual(barsOf(pageWith({ inkBox }), new Map([[1, null]])).at(-1), {
    ...accent,
    left: 26,
    right: 37,
  });
});

test("no bar when a hidden row touches a visible one, but two hidden rows may touch", () => {
  const [first, second, third] = pageWith().strips;
  const page = pageWith({
    strips: [{ ...first, stuck: ["bottom"] }, { ...second, stuck: ["top"] }, third],
  });
  assert.throws(() => barsOf(page, new Map([[1, null]])), /impossible à séparer/);
  const both = new Map([0, 1].map((row) => [row, null]));
  assert.equal(barsOf(page, both).length, 2);
});
