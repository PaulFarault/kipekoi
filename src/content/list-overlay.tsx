import { render } from "preact";
import { formatEuros } from "../domain/format.ts";
import type { Cents } from "../domain/money.ts";
import type { MonthTotal } from "../domain/month-totals.ts";
import { type DisplayedRow, keyOf } from "../intermarche/receipt-list.ts";
import styles from "./list-overlay.shadow.css";
import { shadowHost } from "./shadow.ts";

const BUTTONS_WIDTH = 116; // pixels, kept free on the left of the prices
const PRICES_WIDTH = 92; // at least, so that the buttons are above each other
const GAP = 12;

/** What to show on a row, besides what the site does. */
export interface Badge {
  row: DisplayedRow;
  status: "loading" | "review" | "confirmed" | "done";
  /** What the receipt really cost, or null: the price of the site stays. */
  cost: Cents | null;
  isDisabled: boolean;
  onPress(): void;
}

/** A month, the title that the site gives it, and its first row. */
export interface DisplayedMonth extends MonthTotal {
  title: HTMLElement;
  first: DisplayedRow;
}

/** A layer over one of the site's lists. The list itself is only moved aside. */
export class ListOverlay {
  #list: HTMLElement;
  #layer = shadowHost(styles);

  constructor(list: HTMLElement, onResize: () => void) {
    this.#list = list;
    new ResizeObserver(onResize).observe(list);
  }

  /** `rows` are all those of the list, even without a badge. */
  show(rows: DisplayedRow[], badges: Badge[], months: DisplayedMonth[]): void {
    if (this.#layer.host.parentElement !== this.#list) {
      this.#list.style.position = "relative";
      this.#list.append(this.#layer.host);
    }
    const replaced = new Set(badges.filter(({ cost }) => cost !== null).map(({ row }) => row));
    for (const row of rows) {
      Object.assign(row.price.style, {
        marginLeft: `${BUTTONS_WIDTH}px`,
        minWidth: `${PRICES_WIDTH}px`,
        textAlign: "right",
        visibility: replaced.has(row) ? "hidden" : "",
      });
    }
    // Measured once everything is moved.
    const origin = this.#list.getBoundingClientRect();
    const placed = badges.map((badge) => ({ ...badge, ...placeOf(badge.row, origin) }));
    render(
      <>
        {placed.map((badge) => (
          <BadgeButton key={keyOf(badge.row)} {...badge} />
        ))}
        {months.map((month) => (
          <MonthCost key={month.month} {...month} {...placeOfMonth(month, origin)} />
        ))}
        {placed.map(({ row, cost, right, middle }) =>
          cost === null ? null : (
            <Cost key={`cost ${keyOf(row)}`} {...{ row, cost, right, middle }} />
          ),
        )}
      </>,
      this.#layer.root,
    );
  }

  /** Leaves the list as the site made it. */
  remove(rows: DisplayedRow[]): void {
    if (!this.#layer.host.isConnected) return;
    this.#layer.host.remove();
    for (const { price } of rows) {
      for (const name of ["margin-left", "min-width", "text-align", "visibility"])
        price.style.removeProperty(name);
    }
  }
}

/** Where the price of a row is, in its list. */
interface Place {
  left: number;
  right: number;
  middle: number;
}

function placeOf({ element, price }: DisplayedRow, origin: DOMRect): Place {
  const { top, height } = element.getBoundingClientRect();
  const { left, right } = price.getBoundingClientRect();
  return {
    left: left - origin.left,
    right: right - origin.left,
    middle: top + height / 2 - origin.top,
  };
}

/** On the line of the title, up to the right of the prices. */
function placeOfMonth({ title, first }: DisplayedMonth, origin: DOMRect) {
  const text = document.createRange();
  text.selectNodeContents(title);
  const { right: start, top, height } = text.getBoundingClientRect();
  const { right } = first.price.getBoundingClientRect();
  return {
    right: right - origin.left,
    middle: top + height / 2 - origin.top,
    width: Math.max(0, right - start - GAP),
  };
}

type MonthCostProps = DisplayedMonth & Omit<Place, "left"> & { width: number };

/** As on the rows: what it cost, and what was paid, only if there is room for it. */
function MonthCost({ title, total, cost, isPartial, right, middle, width }: MonthCostProps) {
  const { fontFamily, fontSize, color } = getComputedStyle(title);
  const place = { left: `${right}px`, top: `${middle}px`, width: `${width}px` };
  return (
    <p class="month" style={{ ...place, fontFamily, fontSize, color }}>
      <strong>
        {isPartial && (
          <>
            <span class="spoken">au moins </span>
            <span aria-hidden="true">≥ </span>
          </>
        )}
        {formatEuros(cost)}
      </strong>
      {cost !== total && <span class="paid">sur {formatEuros(total)}</span>}
    </p>
  );
}

function BadgeButton({ row, status, cost, isDisabled, onPress, left, middle }: Badge & Place) {
  const { text, title } = {
    loading: { text: "", title: "Chargement" },
    review: { text: "Ventiler", title: "Ventiler" },
    confirmed: { text: "À publier", title: "À publier" },
    done: { text: "", title: cost === null ? "Rien à partager" : "Dans le Tricount" },
  }[status];
  const [date, time] = row.when.split("T");
  return (
    <button
      type="button"
      class={status}
      title={title}
      aria-label={`${title}, ticket du ${date.split("-").reverse().join("/")} à ${time}`}
      disabled={isDisabled}
      onClick={onPress}
      style={{ left: `${left - GAP}px`, top: `${middle}px` }}
    >
      {text}
    </button>
  );
}

/** In the site's own letters, over its price: that one tells which receipt it is. */
function Cost({
  row,
  cost,
  right,
  middle,
}: { row: DisplayedRow; cost: Cents } & Omit<Place, "left">) {
  const { fontFamily, fontSize, fontWeight, color } = getComputedStyle(row.price);
  const paid = formatEuros(row.total);
  return (
    <p style={{ left: `${right}px`, top: `${middle}px` }}>
      <span style={{ fontFamily, fontSize, fontWeight, color }}>{formatEuros(cost)}</span>
      <span class="paid">sur {paid}</span>
    </p>
  );
}
