/**
 * An element whose content the page of the site can't see, nor its styles change. Not
 * displayed yet.
 */
export function shadowHost(styles: string): { host: HTMLElement; root: HTMLElement } {
  const host = document.createElement("div");
  const style = document.createElement("style");
  style.textContent = styles;
  const root = document.createElement("div");
  host.attachShadow({ mode: "closed" }).append(style, root);
  return { host, root };
}
