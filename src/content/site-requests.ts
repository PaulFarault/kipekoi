import { type SiteAnswer, SiteError } from "../intermarche/download-receipts.ts";

const PAUSE = 5_000; // ms, between any two requests
const TIMEOUT = 60_000; // ms

let lastRequest = 0; // when it ended

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Asks the API of the site as its own page does: other requests may be refused. */
export async function sendAsPage(
  address: string,
  headers: Record<string, string>,
): Promise<SiteAnswer> {
  await sleep(Math.max(0, lastRequest + PAUSE - Date.now()));
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    const error = new SiteError("Le site ne répond pas. Réessayez plus tard.");
    timer = setTimeout(() => reject(error), TIMEOUT);
  });
  try {
    return await Promise.race([fetchBytes(address, headers), timeout]);
  } finally {
    clearTimeout(timer);
    lastRequest = Date.now();
  }
}

async function fetchBytes(address: string, headers: Record<string, string>): Promise<SiteAnswer> {
  const response = await content.fetch(address, cloneInto({ headers }, window));
  // Copied out of the page: what comes from it can't be used directly here.
  const blob = await response.blob();
  return { status: response.status, bytes: await new Response(blob).arrayBuffer() };
}
