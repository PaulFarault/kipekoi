/** A piece of text found by pdf.js, in points from the bottom left of the page. */
export interface TextPiece {
  str: string;
  /** The last two numbers are its place. */
  transform: number[];
  width: number;
  height: number;
}

/** From the left edge of the page to both sides of something. */
export type Extent = [left: number, right: number];

export interface TextRow {
  text: string;
  /** Where each character of the text is. */
  characters: Extent[];
  /** Its baseline, from the bottom of the page. */
  y: number;
  size: number;
}

interface Piece {
  text: string;
  x: number;
  y: number;
  size: number;
  width: number;
}

const SAME_ROW = 3; // points
const SPACE = 0.2; // of the size of the text: a smaller gap isn't one

/** The rows of a receipt, from top to bottom, in points. */
export function textRows(items: TextPiece[]): TextRow[] {
  const pieces = items
    .filter(({ str }) => str.trim())
    .map(({ str, transform, width, height }): Piece => {
      return { text: str, x: transform[4], y: transform[5], size: height, width };
    })
    .sort((a, b) => b.y - a.y);
  const rows: { y: number; pieces: Piece[] }[] = [];
  for (const piece of pieces) {
    const row = rows.at(-1);
    if (row && Math.abs(row.y - piece.y) < SAME_ROW) row.pieces.push(piece);
    else rows.push({ y: piece.y, pieces: [piece] });
  }
  return rows.map((row) => joined(row.y, row.pieces));
}

function joined(y: number, pieces: Piece[]): TextRow {
  let text = "";
  const characters: Extent[] = [];
  const add = (added: string, from: number, to: number) => {
    const width = (to - from) / added.length;
    text += added;
    for (let i = 0; i < added.length; i++)
      characters.push([from + i * width, from + (i + 1) * width]);
  };

  let end: number | null = null;
  for (const piece of pieces.sort((a, b) => a.x - b.x)) {
    const gap = end === null ? 0 : piece.x - end;
    if (end !== null && gap > piece.size * SPACE) {
      // As many spaces as on the receipt, whose characters all have the same width.
      const count = Math.max(1, Math.round((gap * piece.text.length) / piece.width));
      add(" ".repeat(count), end, piece.x);
    }
    end = piece.x + piece.width;
    add(piece.text, piece.x, end);
  }

  const start = text.length - text.trimStart().length;
  const trimmed = text.trim();
  return {
    text: trimmed,
    characters: characters.slice(start, start + trimmed.length),
    y,
    size: Math.max(...pieces.map(({ size }) => size)),
  };
}
