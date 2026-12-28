/** The emoji of an expense is its category: one of these, or "Name 🎲" for any other. */
export const CATEGORIES: Record<string, { emoji: string; name: string }> = {
  GROCERIES: { emoji: "🛒", name: "Courses" },
  FOOD_AND_DRINK: { emoji: "🍔", name: "Restaurants" },
  RENT_AND_UTILITIES: { emoji: "🏠", name: "Loyer et charges" },
  SHOPPING: { emoji: "🛍️", name: "Shopping" },
  ENTERTAINMENT: { emoji: "🎤", name: "Loisirs" },
  TRANSPORT: { emoji: "🚕", name: "Transport" },
  TRAVEL: { emoji: "🛏️", name: "Hébergement" },
  HEALTHCARE: { emoji: "🦷", name: "Santé" },
  INSURANCE: { emoji: "🧯", name: "Assurance" },
  OTHER: { emoji: "✋", name: "Autre" },
};
export const USUAL_CATEGORY = "GROCERIES";

export interface Category {
  emoji: string;
  name: string;
  isCustom: boolean;
}

export function categoryOf(category: string): Category {
  if (Object.hasOwn(CATEGORIES, category)) return { ...CATEGORIES[category], isCustom: false };
  const [, name, emoji] = category.match(/^(.*) (\S+)$/) ?? ["", category, "✋"];
  return { emoji, name, isCustom: true };
}

export const customCategory = (name: string, emoji: string): string => `${name} ${emoji}`;

export const isEmoji = (text: string): boolean =>
  /^(\p{RGI_Emoji}|\p{Extended_Pictographic})\uFE0F?$/v.test(text);
