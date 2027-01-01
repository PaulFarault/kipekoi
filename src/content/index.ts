/**
 * On the site's own list of receipts: on the left of each price, a button, or a tick once it is
 * sorted; the price becomes what the receipt really cost. Next to each month, its total.
 */

import { monthTotals } from "../domain/month-totals.ts";
import { downloadReceipts } from "../intermarche/download-receipts.ts";
import {
  type DisplayedRow,
  displayedMonths,
  displayedRows,
  keyOf,
  type Row,
  receiptOfRow,
  type Transaction,
  transactionOfRow,
} from "../intermarche/receipt-list.ts";
import { askBackground, type KnownList, type SiteService, serve } from "../messages.ts";
import { DEFAULT_COLOR } from "../ui/look.ts";
import { type Badge, ListOverlay } from "./list-overlay.tsx";
import { hideNotice, showError } from "./notice.tsx";
import { closeReviewWindow, openReviewWindow } from "./review-window.tsx";
import { sendAsPage } from "./site-requests.ts";

let known: KnownList = {
  isReady: false,
  transactions: [],
  receipts: [],
  color: DEFAULT_COLOR,
};
let loading: string | null = null; // the key of the row being downloaded
let isShown = false; // whether the list was seen, since the page was loaded
const overlays = new WeakMap<HTMLElement, ListOverlay>();

async function refresh(): Promise<void> {
  known = await askBackground("getKnownList");
  draw();
}

function draw(): void {
  const rows = displayedRows(document); // whatever the address, which may change
  if (known.isReady && rows.length && !isShown) {
    isShown = true;
    askBackground("listShown").catch(console.error);
  }
  const lists = Map.groupBy(rows, ({ element }) => element.parentElement as HTMLElement);
  const badges = new Map(rows.map((row) => [row, known.isReady ? badgeOf(row, rows) : null]));
  const totals = monthTotals(
    rows.map((row) => ({ when: row.when, total: row.total, cost: badges.get(row)?.cost ?? null })),
  );
  const titles = known.isReady ? displayedMonths(document) : new Map<string, HTMLElement>();
  const months = totals.flatMap((total) => {
    const title = titles.get(total.month);
    const first = rows.find(({ when }) => when.startsWith(total.month));
    return title && first ? [{ ...total, title, first }] : [];
  });
  for (const [list, listRows] of lists) {
    if (!known.isReady) {
      overlays.get(list)?.remove(listRows);
      continue;
    }
    const overlay = overlays.get(list) ?? new ListOverlay(list, draw);
    overlays.set(list, overlay);
    overlay.show(
      listRows,
      listRows.flatMap((row) => badges.get(row) ?? []),
      months.filter(({ first }) => listRows.includes(first)),
    );
  }
}

/** Null when it isn't certain which receipt it is. */
function badgeOf(row: DisplayedRow, rows: DisplayedRow[]): Badge | null {
  const key = keyOf(row);
  if (rows.filter((other) => keyOf(other) === key).length > 1) return null;
  const receipt = receiptOfRow(row, known.receipts);
  const transaction = transactionOfRow(row, known.transactions);
  const isHere = receipt?.isHere ?? false;
  if (!isHere && !transaction) return null;
  const isLoading = loading === key;
  return {
    row,
    status: isLoading ? "loading" : (receipt?.status ?? "review"),
    cost: receipt?.cost ?? null,
    isDisabled: isLoading || (!isHere && loading !== null),
    onPress: () => {
      if (isHere) openReviewWindow(row, refresh);
      else if (transaction) downloadAndOpen(row, transaction);
    },
  };
}

async function downloadAndOpen(row: Row, transaction: Transaction): Promise<void> {
  hideNotice();
  try {
    await download(row, transaction);
    openReviewWindow(row, refresh);
  } catch (error) {
    console.error(error);
    showError(error as Error, known.color);
  }
}

/** The PDFs are kept by the extension, to be read when the window opens. */
async function download(row: Row, { transactionId, date }: Transaction): Promise<void> {
  loading = keyOf(row);
  draw();
  try {
    const session = await askBackground("getSession");
    const pdfs = await downloadReceipts(transactionId, session, sendAsPage);
    for (const bytes of pdfs) await askBackground("keepPdf", { name: date.slice(0, 10), bytes });
  } finally {
    loading = null;
    draw();
  }
}

async function fetchAgain(row: Row): Promise<void> {
  if (loading !== null) throw new Error("Un autre ticket est en cours de chargement");
  const transaction = transactionOfRow(row, known.transactions);
  if (!transaction) {
    throw new Error(
      "Ce ticket n'est pas dans la liste du site : rechargez la page, ou affichez les tickets plus anciens",
    );
  }
  await download(row, transaction);
}

/** Draws at most once per frame. */
let isPlanned = false;
function planDraw(): void {
  if (isPlanned) return;
  isPlanned = true;
  requestAnimationFrame(() => {
    isPlanned = false;
    draw();
  });
}

serve<SiteService>({ refresh, closeWindow: closeReviewWindow, fetchAgain });
// The site draws its list when it wants.
new MutationObserver(planDraw).observe(document.body, {
  childList: true,
  subtree: true,
  characterData: true,
});
refresh();
