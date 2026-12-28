import type { TextRow } from "./text-rows.ts";

/** Pixels per point: readable on a phone. */
export const SCALE = 1.2;
// Room taken by a row around its baseline, in font sizes.
const ABOVE = 0.9;
const BELOW = 0.27;

type Side = "top" | "bottom";

/** Where a row is in the picture, in pixels. */
export interface Strip {
  top: number;
  bottom: number;
}

export interface CutStrip extends Strip {
  /** The sides where what is printed touches the row next to it. */
  stuck: Side[];
}

/** The strip of each row, without any overlap. `pageHeight` is in points. */
export function stripsOf(rows: Pick<TextRow, "y" | "size">[], pageHeight: number): Strip[] {
  let previous = 0;
  return rows.map(({ y, size }) => {
    const base = (pageHeight - y) * SCALE;
    const top = Math.max(previous, Math.round(base - size * SCALE * ABOVE));
    const bottom = Math.round(base + size * SCALE * BELOW);
    previous = bottom;
    return { top, bottom };
  });
}

/**
 * Moves the edges to the nearest blank line of pixels, as an accent can rise higher than
 * expected.
 */
export function cutWhereBlank(strips: Strip[], isBlank: (y: number) => boolean): CutStrip[] {
  const nearestBlank = (y: number) =>
    [0, -1, -2, -3, -4, -5, 1, 2].map((d) => y + d).find((line) => line >= 0 && isBlank(line));
  const result = strips.map((strip): CutStrip => ({ ...strip, stuck: [] }));
  const move = (...edges: [CutStrip, Side][]) => {
    const [strip, side] = edges[0];
    const line = nearestBlank(strip[side]);
    for (const [moved, itsSide] of edges) {
      if (line === undefined) moved.stuck.push(itsSide);
      else moved[itsSide] = line;
    }
  };
  if (result.length) move([result[0], "top"]);
  result.forEach((strip, i) => {
    const next = result.at(i + 1);
    if (next?.top === strip.bottom) {
      move([strip, "bottom"], [next, "top"]);
    } else {
      move([strip, "bottom"]);
      if (next) move([next, "top"]);
    }
  });
  return result;
}
