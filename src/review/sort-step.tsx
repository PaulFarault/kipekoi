import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { isShared } from "../domain/assignment.ts";
import { lineName } from "../domain/flaws.ts";
import { formatEuros } from "../domain/format.ts";
import type { ItemLine, Line } from "../domain/receipt.ts";
import { LineLabel } from "./line-label.tsx";
import type { Strip } from "./picture/row-strips.ts";
import type { ScreenProps } from "./review.tsx";
import { Action, run, Sheet } from "./sheet.tsx";

/** What is shared, on the receipt itself: each line is covered by a box to tick and a name. */
export function SortStep({ model, onOpen }: ScreenProps) {
  const { receipt } = model;
  const { drawn } = model.picture;
  const [isOriginal, setOriginal] = useState(false);
  const sheet = useRef<HTMLDivElement>(null);
  const start = useRef<HTMLDivElement>(null);
  // Starts at the name of the store: the logo is above.
  useLayoutEffect(() => {
    if (sheet.current && start.current) sheet.current.scrollTop = start.current.offsetTop;
  }, [drawn]);

  const placeOf = ({ top, bottom }: Strip) =>
    drawn && {
      "--top": `${(100 * top) / drawn.height}%`,
      "--height": `${(100 * (bottom - top)) / drawn.height}%`,
    };
  const stripOf = ({ rows }: Line): Strip | undefined =>
    drawn
      ? { top: drawn.strips[rows[0]].top, bottom: drawn.strips[rows[rows.length - 1]].bottom }
      : undefined;
  const firstLine = stripOf(receipt.lines[0]);

  return (
    <Sheet
      model={model}
      title="Sélectionner les articles à partager"
      tool={drawn && <OriginalButton isOn={isOriginal} onPress={() => setOriginal(!isOriginal)} />}
      actions={<SortActions model={model} />}
      sheetRef={sheet}
    >
      <div
        class={["page", drawn && "drawn", drawn && isOriginal && "original"]
          .filter(Boolean)
          .join(" ")}
      >
        {drawn && firstLine && (
          <>
            <div
              class="start"
              ref={start}
              style={placeOf({ top: drawn.strips[0].top, bottom: firstLine.top }) ?? undefined}
            />
            <Printed canvas={drawn.canvas} />
          </>
        )}
        <ul>
          {receipt.lines.map((line) => {
            const people = model.division.people[line.position];
            const strip = stripOf(line);
            const kind =
              people === null ? "undecided" : isShared(people, model.state.me) ? "shared" : "own";
            return (
              <li
                key={line.position}
                class={kind}
                style={{ "--rows": line.rows.length, ...(strip && placeOf(strip)) }}
              >
                <SortLine
                  line={line}
                  kind={kind}
                  name={lineName(line, model.state.products)}
                  label={<LineLabel line={line} products={model.state.products} />}
                  onToggle={() => run(model, () => model.toggle(line))}
                  onEdit={() => onOpen({ kind: "product", label: line.label })}
                />
              </li>
            );
          })}
        </ul>
      </div>
    </Sheet>
  );
}

/** The canvas is drawn once, elsewhere. */
function Printed({ canvas }: { canvas: HTMLCanvasElement }) {
  const place = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    place.current?.replaceChildren(canvas);
  }, [canvas]);
  return <div ref={place} />;
}

function OriginalButton({ isOn, onPress }: { isOn: boolean; onPress(): void }) {
  return (
    <button
      type="button"
      class="eye"
      title={isOn ? "Revenir aux noms lisibles" : "Voir le ticket d'origine"}
      aria-label="Ticket d'origine"
      aria-pressed={isOn}
      onClick={onPress}
    />
  );
}

interface LineProps {
  line: Line;
  kind: "undecided" | "shared" | "own";
  name: string;
  label: preact.ComponentChildren;
  onToggle(): void;
  onEdit(): void;
}

function SortLine({ line, kind, name, label, onToggle, onEdit }: LineProps) {
  // As on the receipt, the quantity has its own row.
  const isLong = line.kind === "item" && line.rows.length === 2;
  return (
    <div class={isLong ? "line long" : "line"}>
      <label>
        <input
          type="checkbox"
          checked={kind === "shared"}
          indeterminate={kind === "undecided"}
          onChange={onToggle}
        />
        <span class="name" title={name}>
          {isLong ? name : label}
        </span>
        {isLong && <span class="count soft">{countOf(line)}</span>}
        <span class="amount">{formatEuros(line.amount)}</span>
      </label>
      {line.kind === "item" && (
        <button
          type="button"
          class="pencil"
          title="Modifier"
          aria-label={`Modifier ${name}`}
          onClick={onEdit}
        />
      )}
    </div>
  );
}

function countOf({ unit, quantity, unitPrice }: ItemLine): string {
  if (unit === "piece") return `${quantity} × ${formatEuros(unitPrice)}`;
  return `${quantity.toLocaleString("fr-FR", { minimumFractionDigits: 3 })} kg × ${formatEuros(unitPrice)}/kg`;
}

function SortActions({ model }: Pick<ScreenProps, "model">) {
  const { sharedLines } = model.division;
  const count = sharedLines.filter(({ kind }) => kind === "item").length;
  return (
    <>
      <Action model={model} kind="back" onPress={() => model.cancel()}>
        Annuler
      </Action>
      <strong>
        {count > 1
          ? `${count} articles partagés`
          : count
            ? "1 article partagé"
            : "Aucun article partagé"}
      </strong>
      {sharedLines.length || model.hasUndecided ? (
        <Action model={model} kind="main" onPress={() => model.goTo(2)}>
          Suivant
        </Action>
      ) : (
        <Action model={model} kind="main" onPress={() => model.finishWithoutExpense()}>
          Terminer
        </Action>
      )}
    </>
  );
}
