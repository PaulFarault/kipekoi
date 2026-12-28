import type { Cents } from "./money.ts";

export const formatEuros = (cents: Cents): string =>
  (cents / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR" });

/** `when` is a local date, with or without its time. */
export const formatDate = (when: string, options: Intl.DateTimeFormatOptions): string =>
  new Date(when).toLocaleString("fr-FR", options);

export const formatList = (texts: string[]): string => new Intl.ListFormat("fr").format(texts);

/** As a sentence: "" stays so. */
export const asSentence = (text: string | null): string =>
  text ? `${text[0].toUpperCase()}${text.slice(1).replace(/\.$/, "")}.` : "";
