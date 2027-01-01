/** The colours that users may choose. No browser here: the icons are made from this by the build. */

/** That of buttons and links. */
export const COLORS = {
  Vert: "#00665a",
  Bleu: "#1457b3",
  Violet: "#6a35d4",
  Rose: "#b01e63",
  Brun: "#7a4a21",
  Ardoise: "#3d4a5c",
};
export const DEFAULT_COLOR = COLORS.Vert;

/** The pride flag: its stripes, aslant, then the same in the shade. */
const PRIDE = {
  name: "Arc-en-ciel",
  face: ["#e40303", "#ff8c00", "#ffed00", "#008026", "#004dff", "#750787"],
  edge: ["#8f0202", "#b36200", "#b3a600", "#004d17", "#0030a0", "#45044f"],
};

/** The card of the icon: its face, then its edge, each from one side to the other. */
export const CARDS = {
  violet: { name: "Violet", face: ["#b794ff", "#7a3ff2"], edge: ["#5a28bd", "#3a1785"] },
  blue: { name: "Bleu", face: ["#8cc0ff", "#2b74ea"], edge: ["#1d54b0", "#12377a"] },
  green: { name: "Vert", face: ["#7fdcb4", "#12946a"], edge: ["#0c6c4d", "#074733"] },
  pink: { name: "Rose", face: ["#ff9fcb", "#e23a86"], edge: ["#ad2463", "#741441"] },
  orange: { name: "Orange", face: ["#ffc08a", "#f0701f"], edge: ["#b64e10", "#7a3208"] },
  black: { name: "Noir", face: ["#8d95a3", "#3a414d"], edge: ["#272c35", "#14171c"] },
  rainbow: PRIDE,
};
export type Card = keyof typeof CARDS;
export const DEFAULT_CARD: Card = "violet";

export const iconOf = (card: Card): string => `icon-${card}.svg`;

/** The picture of the icon, with another card. */
export function paintedIcon(svg: string, card: Card): string {
  const isFlag = card === "rainbow";
  for (const part of ["face", "edge"] as const) {
    const colors: string[] = CARDS[card][part];
    const stops = isFlag ? stripes(colors) : shades(colors);
    const gradient = new RegExp(`(<linearGradient id="${part}"[^>]*>).*?(</linearGradient>)`, "s");
    svg = svg.replace(gradient, `$1${stops}$2`);
  }
  if (!isFlag) return svg;
  return svg
    .replace(/(<linearGradient [^>]*?)x1=[^>]*>/g, `$1x1="14" y1="7" x2="50" y2="52">`) // from corner to corner
    .replace("#ffd447", "#fff"); // the chip would be lost on the yellow
}

const stop = (offset: number, color: string) =>
  `<stop offset="${offset.toFixed(4)}" stop-color="${color}"/>`;
const shades = (colors: string[]) =>
  colors.map((color, i) => stop(i / (colors.length - 1), color)).join("");
const stripes = (colors: string[]) =>
  colors
    .map((color, i) => stop(i / colors.length, color) + stop((i + 1) / colors.length, color))
    .join("");

/** Whether white text is hard to read on a colour, and so is this colour on white. */
export const isTooLight = (color: string): boolean => contrastWithWhite(color) < 4.5;

/** As the accessibility guidelines (WCAG) compute it. */
function contrastWithWhite(color: string): number {
  const [red, green, blue] = [1, 3, 5].map((i) => {
    const part = Number.parseInt(color.slice(i, i + 2), 16) / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
  return 1.05 / (0.2126 * red + 0.7152 * green + 0.0722 * blue + 0.05);
}
