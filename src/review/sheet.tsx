import type { ComponentChildren, Ref } from "preact";
import type { ReviewModel } from "./review-model.ts";

interface Props {
  model: ReviewModel;
  title: string;
  /** On the right of the title. */
  tool?: ComponentChildren;
  /** The buttons. */
  actions: ComponentChildren;
  children: ComponentChildren;
  sheetRef?: Ref<HTMLDivElement>;
}

/** A screen: its title and buttons stay visible, the rest scrolls between them. */
export function Sheet({ model, title, tool, actions, children, sheetRef }: Props) {
  return (
    <div class="sheet" ref={sheetRef}>
      <div class="column">
        <header class="band">
          <h2>{title}</h2>
          {tool}
        </header>
        {children}
        <footer class="band">
          <p class="error" role="alert">
            {model.problem}
          </p>
          <div class="actions">{actions}</div>
        </footer>
      </div>
    </div>
  );
}

interface ActionProps {
  model: ReviewModel;
  kind?: "main" | "back" | "link";
  onPress(): unknown;
  children: ComponentChildren;
}

/** A button at the bottom: none can be pressed while something is being done. */
export function Action({ model, kind, onPress, children }: ActionProps) {
  return (
    <button type="button" class={kind} disabled={model.isBusy} onClick={() => run(model, onPress)}>
      {children}
    </button>
  );
}

/** Does something, and tells what went wrong instead of failing silently. */
export async function run(model: ReviewModel, action: () => unknown): Promise<void> {
  try {
    await action();
  } catch (error) {
    model.fail(error as Error);
  }
}
