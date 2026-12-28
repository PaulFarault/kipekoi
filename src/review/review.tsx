import { useEffect, useReducer, useState } from "preact/hooks";
import { formatDate } from "../domain/format.ts";
import { onChange } from "../messages.ts";
import { CategoryDialog } from "./dialogs/category-dialog.tsx";
import { PhotoDialog } from "./dialogs/photo-dialog.tsx";
import { ProductDialog } from "./dialogs/product-dialog.tsx";
import { DivideStep } from "./divide-step.tsx";
import { FinishedReceipt } from "./finished-receipt.tsx";
import type { ReviewModel } from "./review-model.ts";
import { SortStep } from "./sort-step.tsx";

/** What is open over the receipt. */
export type OpenDialog =
  { kind: "photo" } | { kind: "category" } | { kind: "product"; label: string };

export interface ScreenProps {
  model: ReviewModel;
  onOpen(dialog: OpenDialog): void;
}

export function Review({ model }: { model: ReviewModel }) {
  const [, refresh] = useReducer((count: number) => count + 1, 0);
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  useEffect(() => {
    model.start(() => refresh(undefined)).catch((error) => model.fail(error));
    onChange(() => model.reload().catch((error) => model.fail(error)));
  }, []);

  const closeDialog = () => setDialog(null);
  return (
    <>
      <p id="status" role="status">
        {model.notice}
      </p>
      <section id="receipt" aria-label="Ticket">
        <h1>{formatDate(model.receipt.when, { dateStyle: "full", timeStyle: "short" })}</h1>
        <Screen model={model} onOpen={setDialog} />
      </section>
      {dialog?.kind === "photo" && <PhotoDialog model={model} onClose={closeDialog} />}
      {dialog?.kind === "category" && <CategoryDialog model={model} onClose={closeDialog} />}
      {dialog?.kind === "product" && (
        <ProductDialog model={model} label={dialog.label} onClose={closeDialog} />
      )}
    </>
  );
}

function Screen(props: ScreenProps) {
  const { choice, step } = props.model;
  if (choice.status !== "review") return <FinishedReceipt key={choice.status} {...props} />;
  return step === 1 ? <SortStep key="sort" {...props} /> : <DivideStep key="divide" {...props} />;
}
