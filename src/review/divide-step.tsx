import {
  canFollow,
  giving,
  including,
  isDecided,
  lineDivision,
  type Mode,
  ownLines,
} from "../domain/divide-lines.ts";
import { flawOf, lineName } from "../domain/flaws.ts";
import { asSentence, formatEuros } from "../domain/format.ts";
import type { Line } from "../domain/receipt.ts";
import { DivisionRow } from "./division-row.tsx";
import { ExpenseForm } from "./expense-form.tsx";
import { LineLabel } from "./line-label.tsx";
import type { ScreenProps } from "./review.tsx";
import type { ReviewModel, WholeMode } from "./review-model.ts";
import { Action, run, Sheet } from "./sheet.tsx";

const MODES: Record<Mode, string> = {
  equal: "Parts égales",
  parts: "En parts",
  amounts: "Montants",
};
const WHOLE_MODES: Record<WholeMode, string> = { ...MODES, items: "Ventiler par article" };

/** The expense, and how it is divided, as in Tricount. */
export function DivideStep(props: ScreenProps) {
  const { model } = props;
  const { sharedLines } = model.division;
  return (
    <Sheet
      model={model}
      title={`Dépense pour « ${model.state.tricount.title} »`}
      actions={
        <>
          <Action model={model} kind="back" onPress={() => model.goTo(1)}>
            Retour
          </Action>
          <Action model={model} kind="link" onPress={() => model.confirm()}>
            L'ajouter à la main
          </Action>
          <Action model={model} kind="main" onPress={() => model.publish()}>
            Publier dans le Tricount
          </Action>
        </>
      }
    >
      <div>
        <ExpenseForm {...props} />
        <ul class="items">
          <WholeRow model={model} />
        </ul>
        {model.wholeMode === "items" && (
          <section class="each">
            <h3>
              {sharedLines.length > 1
                ? `Répartition des ${sharedLines.length} articles`
                : "Répartition de l'article"}
            </h3>
            <ul class="items">
              {sharedLines.map((line) => (
                <LineRow key={line.position} model={model} line={line} />
              ))}
            </ul>
          </section>
        )}
      </div>
    </Sheet>
  );
}

function WholeRow({ model }: { model: ReviewModel }) {
  const { total, shares } = model.division;
  return (
    <DivisionRow
      class="totals"
      name="Total partagé"
      label="Total partagé"
      amount={formatEuros(total)}
      modes={WHOLE_MODES}
      mode={model.wholeMode}
      onMode={(mode) => run(model, () => model.divideWholeIn(mode))}
      everyone={model.everyone}
      division={model.wholeDivision}
      shares={shares}
      onInclude={(person, isIn) => run(model, () => model.divideWhole(including(person, isIn)))}
      onNumber={(person, n) => run(model, () => model.divideWhole(giving(person, n)))}
      note={asSentence(wholeFlaw(model))}
    />
  );
}

function wholeFlaw(model: ReviewModel): string | null {
  const { division, choice, state } = model;
  if (model.wholeMode === "items")
    return model.flaw && "provisoire : des articles restent à répartir";
  if (division.whole) return model.flaw;
  const [line] = ownLines(choice, division); // the others are alike
  return flawOf(line.amount, division.ways[line.position], state.me, state.me);
}

function LineRow({ model, line }: { model: ReviewModel; line: Line }) {
  const { choice, division, state, receipt } = model;
  const isFollowing = line.kind === "discount" && !isDecided(choice, line);
  const isAbleToFollow =
    line.kind === "discount" && (isFollowing || canFollow(choice, line, receipt.lines, state));
  const current = lineDivision(division, line);
  const flaw = isFollowing
    ? null
    : flawOf(line.amount, division.ways[line.position], state.me, state.me);
  return (
    <DivisionRow
      name={<LineLabel line={line} products={state.products} />}
      label={lineName(line, state.products)}
      amount={formatEuros(line.amount)}
      modes={{ ...(isAbleToFollow && { follow: "Comme l'article" }), ...MODES }}
      mode={isFollowing ? "follow" : current.mode}
      onMode={(mode) =>
        run(model, () =>
          mode === "follow" ? model.follow(line) : model.divideLineIn(mode as Mode, line),
        )
      }
      everyone={model.everyone}
      division={isFollowing ? null : current}
      shares={model.sharesOf(line)}
      onInclude={(person, isIn) =>
        run(model, () => model.divideLine(line, including(person, isIn)))
      }
      onNumber={(person, n) => run(model, () => model.divideLine(line, giving(person, n)))}
      note={asSentence(flaw)}
    />
  );
}
