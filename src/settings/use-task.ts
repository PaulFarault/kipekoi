import { useState } from "preact/hooks";
import { asSentence } from "../domain/format.ts";

export interface Task {
  isRunning: boolean;
  /** What was done, or went wrong. */
  outcome: { text: string; isError: boolean };
  /** Does something, that may resolve with a text to tell. It starts at once, as part of the click. */
  run(action: () => Promise<unknown>): Promise<void>;
}

const NOTHING = { text: "", isError: false };

export function useTask(): Task {
  const [isRunning, setRunning] = useState(false);
  const [outcome, setOutcome] = useState(NOTHING);
  const run: Task["run"] = async (action) => {
    setRunning(true);
    setOutcome(NOTHING);
    try {
      const told = await action();
      setOutcome({ text: typeof told === "string" ? told : "", isError: false });
    } catch (error) {
      console.error(error);
      setOutcome({ text: asSentence((error as Error).message), isError: true });
    } finally {
      setRunning(false);
    }
  };
  return { isRunning, outcome, run };
}
