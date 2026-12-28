import type { Redaction, Span } from "../../domain/redaction.ts";
import type { CutStrip } from "./row-strips.ts";
import type { Extent } from "./text-rows.ts";

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** What is known of a drawn receipt, in pixels. */
export interface PageLayout {
  height: number;
  strips: CutStrip[];
  /** For each row, where its characters are. */
  characters: Extent[][];
  /** Whether nothing is printed on a line of pixels. */
  isBlank(y: number): boolean;
  /** What surrounds all that is printed between two lines, or null. */
  inkBox(top: number, bottom: number): Box | null;
}

const MARGIN = 4; // pixels around what is covered
const GAP = 3; // pixels at most between two bars

/**
 * The bars that cover what is hidden. Those of whole rows have the same width, which tells
 * nothing of what is under them. What is drawn next to a hidden row, between the rows, is
 * covered too.
 */
export function barsOf(page: PageLayout, redaction: Redaction): Box[] {
  const { strips, characters, inkBox, isBlank, height } = page;
  const wholeRows = [...redaction]
    .filter(([row, span]) => !span && characters[row].length)
    .map(([row]) => characters[row]);
  const widest: Extent = [
    Math.min(...wholeRows.map((extents) => extents[0][0])),
    Math.max(...wholeRows.map((extents) => extents[extents.length - 1][1])),
  ];

  const bars: Box[] = [];
  for (const [row, span] of [...redaction].sort(([a], [b]) => a - b)) {
    checkApart(strips[row], row, redaction);
    let { top, bottom } = strips[row];
    const [left, right] = span
      ? extentOf(characters[row], span)
      : withInk(widest, inkBox(top, bottom));
    // Only blank lines are left out.
    for (let i = 0; i < GAP && isBlank(top); i++) top++;
    for (let i = 0; i < GAP && isBlank(bottom - 1); i++) bottom--;
    if (top < bottom) bars.push({ left: left - MARGIN, top, right: right + MARGIN, bottom });
  }

  strips.forEach(({ bottom }, row) => {
    if (!redaction.has(row) && !redaction.has(row + 1)) return;
    const next = strips.at(row + 1)?.top ?? height;
    const ink = next > bottom ? inkBox(bottom, next) : null;
    if (ink) bars.push({ ...ink, left: ink.left - MARGIN, right: ink.right + MARGIN });
  });
  return bars;
}

/** A row that touches a visible one can't be hidden without damage, or leaving a trace. */
function checkApart({ stuck }: CutStrip, row: number, redaction: Redaction): void {
  const isStuck =
    (stuck.includes("top") && !redaction.has(row - 1)) ||
    (stuck.includes("bottom") && !redaction.has(row + 1));
  if (isStuck) throw new Error(`ligne ${row + 1} impossible à séparer de ses voisines`);
}

const extentOf = (characters: Extent[], [start, end]: Span): Extent => [
  characters[start][0],
  characters[end - 1][1],
];

const withInk = ([left, right]: Extent, ink: Box | null): Extent => [
  Math.min(left, ink?.left ?? left),
  Math.max(right, ink?.right ?? right),
];
