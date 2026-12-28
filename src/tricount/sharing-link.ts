const LINK =
  /^(?:https?:\/\/)?(?:www\.)?tricount\.com\/(?:[a-z]{2}\/)?([A-Za-z0-9]{8,})\/?(?:[?#].*)?$/;

/**
 * The secret in the sharing link of a Tricount. It is all it takes to read and change it: it
 * must stay in this browser.
 */
export function secretOfLink(text: string): string {
  const secret = text.trim().match(LINK)?.[1];
  if (!secret) throw new Error("Ce n'est pas un lien de partage Tricount (https://tricount.com/…)");
  return secret;
}
