import type { ComponentChildren } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";

interface Props {
  id?: string;
  title: string;
  onClose(): void;
  /** Whether a click outside closes it. */
  isLight?: boolean;
  children: ComponentChildren;
}

/** A modal window, open as long as it is there. `title` is for screen readers. */
export function Dialog({ id, title, onClose, isLight = false, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    if (isLight) dialog.current?.setAttribute("closedby", "any");
    dialog.current?.showModal();
  }, []);
  return (
    <dialog id={id} ref={dialog} aria-label={title} onClose={onClose}>
      {children}
    </dialog>
  );
}
