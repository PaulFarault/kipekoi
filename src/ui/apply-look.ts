import { readSetting } from "../storage/settings.ts";
import { type Card, DEFAULT_CARD, DEFAULT_COLOR, iconOf } from "./look.ts";

/** Gives a page of the extension the chosen colours. Wait for it before displaying anything. */
export async function applyLook(): Promise<void> {
  try {
    const [color, card] = await Promise.all([readSetting("color"), readSetting("card")]);
    applyColor(color ?? DEFAULT_COLOR);
    applyCard(card ?? DEFAULT_CARD);
  } catch (error) {
    console.error(error); // the page can do without
  }
}

export const applyColor = (color: string): void =>
  document.documentElement.style.setProperty("--main", color);

/** In the tab. */
export function applyCard(card: Card): void {
  const link = document.querySelector<HTMLLinkElement>("link[rel=icon]");
  if (link) link.href = iconOf(card);
}
