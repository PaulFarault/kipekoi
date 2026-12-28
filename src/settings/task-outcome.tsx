import type { Task } from "./use-task.ts";

/** What a task did, or why it failed. */
export function TaskOutcome({ task }: { task: Task }) {
  const { text, isError } = task.outcome;
  return (
    <p class={isError ? "error" : ""} role="status">
      {text}
    </p>
  );
}
