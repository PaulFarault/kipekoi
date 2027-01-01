/** What pages can't do themselves, and what must go on without them. */
import { isReady } from "../domain/app-state.ts";
import { knownReceipts } from "../domain/follow-up.ts";
import { isOnSite, ORIGIN } from "../intermarche/addresses.ts";
import {
  announceChange,
  askSite,
  type BackgroundService,
  type KnownList,
  serve,
} from "../messages.ts";
import { loadState } from "../storage/app-state.ts";
import { readAll, write } from "../storage/database.ts";
import { readSetting } from "../storage/settings.ts";
import { TRICOUNT_ORIGIN } from "../tricount/api.ts";
import { DEFAULT_CARD, DEFAULT_COLOR, iconOf } from "../ui/look.ts";
import { followExpenses } from "./expense-follower.ts";
import { deleteUselessPdfs, savePdf, saveUnreadPdf } from "./pdf-files.ts";
import { SiteWatcher } from "./site-watcher.ts";

const watcher = new SiteWatcher(refreshSite);

// The choices are only here: Firefox must not remove them when the disk is almost full. The
// permission "unlimitedStorage" isn't enough, but avoids a question.
navigator.storage.persist().catch(console.error);
updateBadge().catch(console.error);
updateIcon().catch(console.error);

serve<BackgroundService>({
  getSession: () => watcher.session,
  getKnownList,
  listShown: async () => {
    await follow({ isAsked: false }).catch(console.error); // nobody asked for it
  },
  keepPdf: (pdf) =>
    write(["inbox"], ({ inbox }) => {
      inbox.add(pdf);
    }),
  isOverSite: (_, _tab, address) => isOnSite(address),
  closeWindow: (_, tab) => askSite(tabOf(tab), "closeWindow"),
  fetchAgain: (row, tab) => askSite(tabOf(tab), "fetchAgain", row),
  changed: async () => {
    refreshSite();
    await Promise.all([updateBadge(), updateIcon()]);
  },
  followExpenses: () => follow({ isAsked: true }),
  receiptDone: deleteUselessPdfs,
  savePdf,
  saveUnreadPdf,
});

function tabOf(id: number | undefined): number {
  if (id === undefined) throw new Error("aucun onglet");
  return id;
}

async function getKnownList(): Promise<KnownList> {
  const [state, receipts, color = DEFAULT_COLOR] = await Promise.all([
    loadState(),
    readAll("receipts"),
    readSetting("color"),
  ]);
  if (!isReady(state)) return { isReady: false, transactions: [], receipts: [], color };
  return {
    isReady: true,
    transactions: watcher.transactions,
    receipts: knownReceipts(receipts, state),
    color,
  };
}

async function follow(options: { isAsked: boolean }): Promise<void> {
  if (!(await followExpenses(options))) return;
  announceChange();
  refreshSite();
}

async function refreshSite(): Promise<void> {
  for (const { id } of await browser.tabs.query({ url: `${ORIGIN}/*` })) {
    if (id !== undefined) askSite(id, "refresh").catch(() => {}); // loaded before the extension
  }
}

/** The icon tells when the extension waits for its settings. */
async function updateBadge(): Promise<void> {
  await browser.browserAction.setBadgeBackgroundColor({ color: "#a84300" });
  await browser.browserAction.setBadgeText({ text: isReady(await loadState()) ? "" : "!" });
}

/** Firefox forgets it when it closes. */
async function updateIcon(): Promise<void> {
  const card = (await readSetting("card")) ?? DEFAULT_CARD;
  await browser.browserAction.setIcon({ path: iconOf(card) });
}

// The site changes pages without reloading.
browser.tabs.onUpdated.addListener(
  (tabId, { url }) => {
    if (url) askSite(tabId, "refresh").catch(() => {});
  },
  { urls: [`${ORIGIN}/*`] },
);

// Tricount refuses requests that come from a browser, which these headers tell. Only changes
// those of this extension.
browser.webRequest.onBeforeSendHeaders.addListener(
  ({ originUrl, requestHeaders = [] }) => {
    if (!originUrl?.startsWith(browser.runtime.getURL(""))) return {};
    return {
      requestHeaders: requestHeaders.filter(({ name }) => !/^(origin|sec-fetch-.*)$/i.test(name)),
    };
  },
  { urls: [`${TRICOUNT_ORIGIN}/*`] },
  ["blocking", "requestHeaders"],
);
