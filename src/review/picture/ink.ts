import type { Box, PageLayout } from "./bars.ts";

const PAPER = 200; // brightness: what is darker is printed

export const contextOf = (canvas: HTMLCanvasElement): CanvasRenderingContext2D => {
  const context = canvas.getContext("2d");
  if (!context) throw new Error("image impossible à créer");
  return context;
};

/** Finds where something is printed. */
export function inkOf(canvas: HTMLCanvasElement): Pick<PageLayout, "isBlank" | "inkBox"> {
  const { width, height } = canvas;
  const { data } = contextOf(canvas).getImageData(0, 0, width, height);
  const isInk = (x: number, y: number) => data[(y * width + x) * 4] < PAPER;

  /** The first and last pixels printed on each line, or null. */
  const lines = Array.from({ length: height }, (_, y) => {
    let first = 0;
    while (first < width && !isInk(first, y)) first++;
    if (first === width) return null;
    let last = width - 1;
    while (!isInk(last, y)) last--;
    return { first, last };
  });

  return {
    isBlank: (y) => !lines[y], // nothing is printed outside of the page
    inkBox: (top, bottom) => {
      let box = null as Box | null;
      for (let y = Math.max(0, top); y < Math.min(bottom, height); y++) {
        const line = lines[y];
        if (!line) continue;
        box = {
          left: Math.min(box?.left ?? width, line.first),
          right: Math.max(box?.right ?? 0, line.last + 1),
          top: box?.top ?? y,
          bottom: y + 1,
        };
      }
      return box;
    },
  };
}
