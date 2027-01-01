import { useId, useLayoutEffect, useRef, useState } from "preact/hooks";
import type { UsualShare } from "../domain/products/product.ts";

const SHARE_TEXTS: Record<UsualShare, string> = {
  everyone: "Partagé",
  payer: "Pour vous",
  ask: "À choisir",
};
/** Within a sentence. */
export const SHARES: Record<UsualShare, string> = {
  everyone: "partagé",
  payer: "pour vous",
  ask: "à choisir",
};
const ITEM_HEIGHT = 40; // pixels, as in the styles
const PADDING = 6;

/** A group answers: without an answer, it would be of no use. */
const GROUP_CHOICES: UsualShare[] = ["everyone", "payer"];
const PRODUCT_CHOICES: UsualShare[] = [...GROUP_CHOICES, "ask"];

interface Props {
  name: string;
  state: UsualShare;
  isGroup?: boolean;
  onChange(share: UsualShare): void;
}

/**
 * Who a product, or those of a rule, are usually for. Not a `select`: Firefox doesn't display pictures in
 * its list.
 */
export function ShareMenu({ name, state, isGroup = false, onChange }: Props) {
  const choices = isGroup ? GROUP_CHOICES : PRODUCT_CHOICES;
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const [isOpen, setOpen] = useState(false);

  useLayoutEffect(() => {
    if (!isOpen) return;
    const items = itemsOf(menu.current);
    (items.find((item) => item.ariaChecked === "true") ?? items[0])?.focus();
  }, [isOpen]);

  const close = () => {
    button.current?.focus(); // first: what has the focus is about to disappear
    menu.current?.hidePopover();
  };
  return (
    <>
      <button
        ref={button}
        type="button"
        class="share"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-label={`Partage de ${name} : ${SHARE_TEXTS[state]}`}
        popovertarget={id}
        onKeyDown={(e) => {
          if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
          e.preventDefault();
          menu.current?.showPopover();
        }}
      >
        <i class={`picture ${state}`} />
        {SHARE_TEXTS[state]}
      </button>
      <div
        ref={menu}
        id={id}
        popover="auto"
        role="menu"
        aria-label={`Partage de ${name}`}
        class="share-menu"
        onBeforeToggle={(e) => {
          if (e.newState === "open" && button.current)
            place(e.currentTarget, button.current, choices.length);
        }}
        onToggle={(e) => setOpen(e.newState === "open")}
        onKeyDown={(e) => {
          if (e.key === "Tab") return close(); // goes on from the button
          const item = itemAfter(e.key, itemsOf(e.currentTarget));
          if (!item) return;
          e.preventDefault();
          item.focus();
        }}
      >
        {/* Only once it is open: there may be hundreds of menus. */}
        {isOpen &&
          choices.map((share) => (
            <button
              key={share}
              type="button"
              role="menuitemradio"
              aria-checked={share === state}
              tabIndex={-1}
              onPointerMove={(e) => e.currentTarget.focus()}
              onClick={() => {
                close();
                if (share !== state) onChange(share);
              }}
            >
              <i class={`picture ${share}`} />
              {SHARE_TEXTS[share]}
            </button>
          ))}
      </div>
    </>
  );
}

const itemsOf = (menu: HTMLElement | null): HTMLElement[] => [
  ...(menu?.querySelectorAll<HTMLElement>("button") ?? []),
];

function itemAfter(key: string, items: HTMLElement[]): HTMLElement | undefined {
  const current = items.indexOf(document.activeElement as HTMLElement);
  const last = items.length - 1;
  if (key === "ArrowDown") return items[current === last ? 0 : current + 1];
  if (key === "ArrowUp") return items[current <= 0 ? last : current - 1];
  if (key === "Home") return items[0];
  if (key === "End") return items[last];
  return undefined;
}

/** Below the button, or above it if there is no room. It then moves along with the page. */
function place(menu: HTMLElement, button: HTMLElement, count: number): void {
  const { top, bottom, right } = button.getBoundingClientRect();
  const height = count * ITEM_HEIGHT + 2 * PADDING;
  const isBelow = bottom + height < innerHeight || top < height;
  menu.style.top = `${scrollY + (isBelow ? bottom + 4 : top - height - 4)}px`;
  menu.style.right = `${document.documentElement.clientWidth - right}px`;
}
