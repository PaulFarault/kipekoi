const WORD = String.raw`[\p{L}\p{N}_]`;
const EDGE = `(?:(?<=${WORD})(?!${WORD})|(?<!${WORD})(?=${WORD}))`;

/** A pattern where \b knows accented letters, unlike in JavaScript. */
export const wordPattern = (source: string): RegExp =>
  new RegExp(source.replaceAll(String.raw`\b`, EDGE), "u");
