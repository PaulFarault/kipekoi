/** What pages can't do themselves, and what must go on without them. */
import { isReady } from "../domain/app-state.ts";
import { costOf } from "../domain/follow-up.ts";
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
import { TRICOUNT_ORIGIN } from "../tricount/api.ts";
import { followExpenses } from "./expense-follower.ts";
import { deleteUselessPdfs, savePdf, savePdfs } from "./pdf-files.ts";
import { SiteWatcher } from "./site-watcher.ts";

const watcher = new SiteWatcher(refreshSite);

// The choices are only here: Firefox must not remove them when the disk is almost full. The
// permission "unlimitedStorage" isn't enough, but avoids a question.
navigator.storage.persist().catch(console.error);
updateBadge().catch(console.error);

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
    await updateBadge();
  },
  followExpenses: () => follow({ isAsked: true }),
  receiptDone: deleteUselessPdfs,
  savePdf,
  savePdfs,
});

function tabOf(id: number | undefined): number {
  if (id === undefined) throw new Error("aucun onglet");
  return id;
}

async function getKnownList(): Promise<KnownList> {
  const [state, receipts] = await Promise.all([loadState(), readAll("receipts")]);
  if (!isReady(state)) return { isReady: false, transactions: [], receipts: [] };
  return {
    isReady: true,
    transactions: watcher.transactions,
    receipts: receipts.map((receipt) => {
      const choice = state.choices.get(receipt.id);
      return {
        when: receipt.when,
        total: receipt.total,
        status: choice?.status ?? "review",
        cost: choice ? costOf(receipt, choice, state) : null,
      };
    }),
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
