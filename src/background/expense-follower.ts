import { isReady } from "../domain/app-state.ts";
import { followUp } from "../domain/follow-up.ts";
import { loadState } from "../storage/app-state.ts";
import { write } from "../storage/database.ts";
import { readSetting, writeSetting } from "../storage/settings.ts";
import { newTricountClient } from "../storage/tricount-client.ts";

const EVERY = 60 * 60_000; // ms, unless asked by the user

let running: Promise<boolean> | null = null;

/**
 * Reads the Tricount to know what became of all the expenses published in it. Changes nothing
 * there. Whether it was read.
 */
export function followExpenses({ isAsked }: { isAsked: boolean }): Promise<boolean> {
  running ??= readTricount(isAsked).finally(() => {
    running = null;
  });
  return running;
}

async function readTricount(isAsked: boolean): Promise<boolean> {
  const state = await loadState();
  if (!isReady(state)) return false;
  const { link } = state.tricount;
  const sent = new Set(
    [...state.choices.values()].flatMap(({ entry }) => (entry?.sent ? [entry.uuid] : [])),
  );
  if (!sent.size) return false;
  const lastTry = (await readSetting("tried")) ?? 0;
  if (!isAsked && lastTry > Date.now() - EVERY) return false;
  await writeSetting("tried", Date.now()); // even if it fails

  const tricount = await newTricountClient().read(link);
  const now = await loadState(); // what was done meanwhile
  if (now.tricount?.link !== link) return false;
  const changes = followUp(now.choices.values(), tricount).filter(
    // One published while reading isn't there yet: it isn't lost.
    ({ status, replaced }) => status === "done" || sent.has(replaced?.at(-1) ?? ""),
  );
  await write(["choices", "settings"], ({ choices, settings }) => {
    for (const choice of changes) choices.put(choice);
    settings.put(Date.now(), "checked");
  });
  return true;
}
