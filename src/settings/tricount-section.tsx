import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { type AppState, isReady, type ReadyState, type TricountInfo } from "../domain/app-state.ts";
import { formatList } from "../domain/format.ts";
import { memberOfUser, withTricount } from "../domain/membership.ts";
import { announceChange } from "../messages.ts";
import { loadState, saveState } from "../storage/app-state.ts";
import { newTricountClient } from "../storage/tricount-client.ts";
import { secretOfLink } from "../tricount/sharing-link.ts";
import { type Task, useTask } from "./use-task.ts";

interface Props {
  state: AppState;
  onSaved(state: ReadyState): void;
}

type Step =
  | { name: "link" }
  | { name: "member"; tricount: TricountInfo }
  | { name: "linked"; isFirst: boolean };

/** The Tricount, and who the user is in it. */
export function TricountSection({ state, onSaved }: Props) {
  const [step, setStep] = useState<Step>(
    isReady(state) ? { name: "linked", isFirst: false } : { name: "link" },
  );
  const showLinked = () => setStep({ name: "linked", isFirst: false });
  const askMember = (tricount: TricountInfo) => setStep({ name: "member", tricount });

  const save = async (tricount: TricountInfo, uuid: string) => {
    const next = withTricount(await loadState(), tricount, uuid);
    await saveState(next);
    announceChange();
    onSaved(next);
    setStep({ name: "linked", isFirst: !isReady(state) });
  };

  return (
    <section>
      <h2>Tricount</h2>
      {step.name === "link" && (
        <LinkStep state={state} onRead={askMember} onCancel={isReady(state) ? showLinked : null} />
      )}
      {step.name === "member" && (
        <MemberStep
          tricount={step.tricount}
          current={memberOfUser(state, step.tricount.known)}
          onChoose={(uuid) => save(step.tricount, uuid)}
          onBack={() => (isReady(state) ? showLinked() : setStep({ name: "link" }))}
        />
      )}
      {step.name === "linked" && isReady(state) && (
        <LinkedStep
          state={state}
          isFirst={step.isFirst}
          onRead={askMember}
          onChangeTricount={() => setStep({ name: "link" })}
        />
      )}
    </section>
  );
}

/** The Tricount as it is now. */
async function readTricount(link: string): Promise<TricountInfo> {
  const { title, currency, isOpen, members } = await newTricountClient().join(link);
  if (currency !== "EUR") throw new Error("Ce Tricount n'est pas en euros");
  if (!isOpen) throw new Error("Ce Tricount est archivé");
  if (members.length < 2) {
    throw new Error("Il faut au moins deux participants dans ce Tricount");
  }
  return { link, title, known: members };
}

interface LinkStepProps {
  state: AppState;
  onRead(tricount: TricountInfo): void;
  onCancel: (() => void) | null;
}

function LinkStep({ state, onRead, onCancel }: LinkStepProps) {
  const task = useTask();
  const field = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => field.current?.focus(), []);
  return (
    <>
      <p>
        {state.tricount
          ? "Il remplacera l'actuel."
          : "L'extension s'active une fois votre Tricount connecté."}
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const text = field.current?.value ?? "";
          task.run(async () => onRead(await readTricount(secretOfLink(text))));
        }}
      >
        <label>
          Lien de partage
          <input
            ref={field}
            type="text"
            placeholder="https://tricount.com/…"
            autocomplete="off"
            spellcheck={false}
            required
          />
        </label>
        <TaskError task={task} />
        <button type="submit" class="main" disabled={task.isRunning}>
          {task.isRunning ? "Connexion…" : "Continuer"}
        </button>
      </form>
      <p class="soft">
        Dans Tricount, touchez « Partager » pour copier ce lien. Il donne accès à tout le Tricount :
        il reste dans ce navigateur.
      </p>
      {onCancel && (
        <TaskButton task={task} onPress={onCancel}>
          Annuler
        </TaskButton>
      )}
    </>
  );
}

interface MemberStepProps {
  tricount: TricountInfo;
  /** The uuid of the user, if it is known. */
  current: string | undefined;
  onChoose(uuid: string): Promise<void>;
  onBack(): void;
}

/** One press on a name is enough: it can be changed later. */
function MemberStep({ tricount, current, onChoose, onBack }: MemberStepProps) {
  const task = useTask();
  const question = useRef<HTMLParagraphElement>(null);
  // Not a name: an Enter key held since the link would choose it.
  useLayoutEffect(() => question.current?.focus(), []);
  return (
    <>
      <p ref={question} id="question" tabIndex={-1}>
        Qui êtes-vous dans <strong>{tricount.title}</strong> ?
      </p>
      <ul class="members" aria-labelledby="question">
        {tricount.known.map(({ uuid, name }) => (
          <li key={uuid}>
            <button
              type="button"
              aria-current={uuid === current ? "true" : undefined}
              disabled={task.isRunning}
              onClick={() => task.run(() => onChoose(uuid))}
            >
              {name}
            </button>
          </li>
        ))}
      </ul>
      <TaskError task={task} />
      <button type="button" class="link" disabled={task.isRunning} onClick={onBack}>
        Retour
      </button>
    </>
  );
}

interface LinkedStepProps {
  state: ReadyState;
  /** Whether it was just set for the first time. */
  isFirst: boolean;
  onRead(tricount: TricountInfo): void;
  onChangeTricount(): void;
}

function LinkedStep({ state, isFirst, onRead, onChangeTricount }: LinkedStepProps) {
  const task = useTask();
  const { tricount, me, others } = state;
  const [isNew, setNew] = useState(isFirst);
  useEffect(() => {
    const timer = setTimeout(() => setNew(false), 8000);
    return () => clearTimeout(timer);
  }, []);
  return (
    <>
      <p>
        <strong>{tricount.title}</strong> : vous êtes <strong>{me}</strong>, avec{" "}
        {formatList(others)}.
      </p>
      <div role="status">
        {isNew && (
          <p class="toast">
            C'est prêt : un bouton « Ventiler » est maintenant devant chacun de vos tickets.
          </p>
        )}
      </div>
      <TaskButton
        task={task}
        onPress={() => task.run(async () => onRead(await readTricount(tricount.link)))}
      >
        Changer de participant
      </TaskButton>
      <TaskButton task={task} onPress={onChangeTricount}>
        Changer de Tricount
      </TaskButton>
      <TaskError task={task} />
    </>
  );
}

interface TaskButtonProps {
  task: Task;
  onPress(): void;
  children: ComponentChildren;
}

function TaskButton({ task, onPress, children }: TaskButtonProps) {
  return (
    <button type="button" disabled={task.isRunning} onClick={onPress}>
      {children}
    </button>
  );
}

function TaskError({ task }: { task: Task }) {
  return (
    <p class="error" role="alert">
      {task.outcome.text}
    </p>
  );
}
