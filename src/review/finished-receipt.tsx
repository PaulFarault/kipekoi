import type { ComponentChildren } from "preact";
import { useState } from "preact/hooks";
import { formatDate, formatEuros } from "../domain/format.ts";
import type { Cents } from "../domain/money.ts";
import { categoryOf } from "../tricount/categories.ts";
import { LineLabel } from "./line-label.tsx";
import { PhotoButton } from "./photo-button.tsx";
import { publishedExpense } from "./published-expense.ts";
import type { ScreenProps } from "./review.tsx";
import type { ReviewModel } from "./review-model.ts";
import { Action, run, Sheet } from "./sheet.tsx";

/** The expense as Tricount shows it, and what it doesn't tell: the share of each, by item. */
export function FinishedReceipt(props: ScreenProps) {
  const { model } = props;
  const { choice, division, state } = model;
  const actions = <FinishedActions model={model} />;
  if (choice.skipped || !division.sharedLines.length) {
    return (
      <Sheet
        model={model}
        title={choice.skipped ? "Classé sans être trié" : "Rien à partager"}
        actions={actions}
      >
        <p class="part">Aucune dépense pour le Tricount.</p>
      </Sheet>
    );
  }
  const expense = publishedExpense(model);
  const verb =
    choice.status === "confirmed"
      ? "Dépense pour"
      : choice.entry?.sent
        ? "Dépense publiée dans"
        : "Dépense ajoutée à";
  const names = Object.keys(expense.shares);
  const count = division.sharedLines.length;
  return (
    <Sheet model={model} title={`${verb} « ${state.tricount.title} »`} actions={actions}>
      <div>
        <div class="part hero">
          {choice.lost && (
            <p class="note">
              Cette dépense a été supprimée du Tricount. Vous pouvez la publier à nouveau, ou
              rouvrir le ticket.
            </p>
          )}
          <span class="icon">{categoryOf(expense.category).emoji}</span>
          <h3>{expense.title}</h3>
          <strong>{formatEuros(expense.total)}</strong>
          <p class="soft">
            {`Payé par ${expense.payer}, le ${formatDate(expense.when, { dateStyle: "long" })}`}
          </p>
          {choice.entry?.sent && <CheckLine model={model} />}
        </div>
        <div class="part">
          <h3>{names.length > 1 ? `Pour ${names.length} personnes` : "Pour 1 personne"}</h3>
          <ul class="plain">
            {names.map((name) => (
              <Row
                key={name}
                amount={expense.shares[name]}
                note={partsText(expense.unevenParts?.[name])}
              >
                {name}
                {name === state.me && <span class="soft"> (vous)</span>}
              </Row>
            ))}
          </ul>
        </div>
        <div class="part attached">
          <h3>Photo jointe</h3>
          <PhotoButton {...props} />
        </div>
        <div class="part">
          <h3>{count > 1 ? `Détail des ${count} articles` : "Détail de l'article"}</h3>
          <p class="soft">
            {expense.isChanged
              ? "Pas dans le Tricount. La dépense y a été modifiée : ce détail est celui de l'envoi."
              : division.whole
                ? "Pas dans le Tricount. Le total a été réparti directement, pas article par article."
                : "Pas dans le Tricount."}
          </p>
          <ul class="plain">
            {division.sharedLines.map((line) => (
              // Amounts of the whole expense say nothing of each item.
              <Row
                key={line.position}
                amount={line.amount}
                note={division.whole ? "" : sharesText(model.sharesOf(line))}
              >
                <LineLabel line={line} products={state.products} />
              </Row>
            ))}
          </ul>
        </div>
      </div>
    </Sheet>
  );
}

function Row({
  amount,
  note,
  children,
}: {
  amount: Cents;
  note: string;
  children: ComponentChildren;
}) {
  return (
    <li>
      <span>{children}</span>
      <span class="amount">{formatEuros(amount)}</span>
      {note && <span class="soft">{note}</span>}
    </li>
  );
}

const partsText = (n: number | undefined): string => (n ? `${n} part${n > 1 ? "s" : ""}` : "");

const sharesText = (shares: Record<string, Cents>): string =>
  Object.entries(shares)
    .map(([name, cents]) => `${name} ${formatEuros(cents)}`)
    .join(" · ");

/** Where the expense stands, on one line. */
function CheckLine({ model }: { model: ReviewModel }) {
  return (
    <p class="soft check" role="status">
      {checkText(model)}
      <button
        type="button"
        class="link"
        disabled={model.check.isRunning}
        onClick={() => run(model, () => model.followExpense())}
      >
        Vérifier
      </button>
    </p>
  );
}

function checkText({ check, choice: { entry } }: ReviewModel): string {
  if (check.isRunning) return "Vérification dans le Tricount…";
  if (check.error) return `Pas pu vérifier : ${check.error}.`;
  if (check.at && entry?.live) return `Vérifié dans le Tricount ${momentOf(new Date(check.at))}.`;
  if (check.at && entry?.unsure)
    return "Introuvable dans ce Tricount : sans doute publiée dans un autre.";
  return "Publiée, pas encore vérifiée dans le Tricount.";
}

function momentOf(date: Date): string {
  const isToday = date.toDateString() === new Date().toDateString();
  if (isToday) return `à ${date.toLocaleTimeString("fr-FR", { timeStyle: "short" })}`;
  return `le ${date.toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })}`;
}

function FinishedActions({ model }: { model: ReviewModel }) {
  const [isReopening, setReopening] = useState(false);
  const [isCopied, setCopied] = useState(false);
  const isDone = model.choice.status === "done";
  return (
    <>
      <Action
        model={model}
        kind="back"
        onPress={async () => {
          setReopening(true);
          await model.reopen();
          setReopening(false);
        }}
      >
        {isReopening && model.isBusy ? "Chargement…" : "Rouvrir"}
      </Action>
      {isDone ? (
        <Action model={model} kind="main" onPress={() => model.close()}>
          Fermer
        </Action>
      ) : (
        <>
          <Action
            model={model}
            kind="link"
            onPress={async () => {
              await navigator.clipboard.writeText(model.expenseText);
              setCopied(true);
            }}
          >
            {isCopied ? "Copié" : "Copier"}
          </Action>
          <Action model={model} onPress={() => model.markAdded()}>
            C'est dans le Tricount
          </Action>
          <Action model={model} kind="main" onPress={() => model.publish()}>
            Publier dans le Tricount
          </Action>
        </>
      )}
    </>
  );
}
