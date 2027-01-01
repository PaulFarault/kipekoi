import { isReady, type ReadyState } from "../domain/app-state.ts";
import { isShared } from "../domain/assignment.ts";
import { type Choice, finalOf, newChoice, reopened } from "../domain/choice.ts";
import {
  commonDivision,
  type Edit,
  inMode,
  inPartsFor,
  type LineDivision,
  type Mode,
  ownLines,
  wholeAmounts,
  withLineFor,
  withLinesDivided,
  withoutDecision,
  withWhole,
} from "../domain/divide-lines.ts";
import { type Division, divide } from "../domain/division.ts";
import { expenseOf } from "../domain/expense.ts";
import { expenseFlaw, lineName } from "../domain/flaws.ts";
import { asSentence, formatDate, formatEuros } from "../domain/format.ts";
import { type ByName, everyoneIn, type Name, setOf } from "../domain/people.ts";
import { additionTo } from "../domain/products/addition.ts";
import { salesOf } from "../domain/products/catalog.ts";
import { type UsualShare, withProduct } from "../domain/products/product.ts";
import type { Rule } from "../domain/products/rules.ts";
import type { Line, Receipt } from "../domain/receipt.ts";
import type { Row } from "../intermarche/receipt-list.ts";
import { announceChange, askBackground } from "../messages.ts";
import { changeHabits, deleteChoice, loadState, saveChoice } from "../storage/app-state.ts";
import { readAll, readOne } from "../storage/database.ts";
import { readSetting, writeSetting } from "../storage/settings.ts";
import { USUAL_CATEGORY } from "../tricount/categories.ts";
import { readNewPdfs } from "./open-receipt.ts";
import { ReceiptPicture } from "./picture/receipt-picture.ts";
import { publishExpense } from "./publish-expense.ts";

/** 1: what is shared, on the receipt itself; 2: the expense, and how it is divided. */
export type Step = 1 | 2;

/** How the whole expense is divided: at once, or item by item. */
export type WholeMode = Mode | "items";

const USUAL_TITLE = "Courses";

/**
 * One receipt being sorted, and what can be done with it. Choices are saved at once. The
 * screens only display it, and are told when it changes.
 */
export class ReviewModel {
  readonly receipt: Receipt;
  readonly picture: ReceiptPicture;
  state: ReadyState;
  step: Step = 1;
  /** What happens, or went wrong, outside of the receipt itself: a sentence, or "". */
  notice: string;
  /** What prevents going on with the receipt: a sentence, or "". */
  problem = "";
  /** Whether something that can take a while is being done. */
  isBusy = false;
  /** The last time the Tricount was read. */
  check: { at: number | null; isRunning: boolean; error: string } = {
    at: null,
    isRunning: false,
    error: "",
  };

  #row: Row;
  #initial: Choice | undefined; // before anything is changed here
  #division: Division | null = null;
  #isItemized = false; // whether items are divided one by one, even if all are alike
  #onChange: () => void = () => {};

  constructor(row: Row, receipt: Receipt, state: ReadyState, notice: string) {
    this.#row = row;
    this.receipt = receipt;
    this.state = state;
    this.notice = notice;
    this.picture = new ReceiptPicture(receipt);
    this.#initial = state.choices.get(receipt.id);
  }

  /** Displays it from now on, with what takes time to come. */
  async start(onChange: () => void): Promise<void> {
    this.#onChange = onChange;
    this.check.at = (await readSetting("checked")) ?? null;
    this.#changed();
  }

  // --- What it is

  get choice(): Choice {
    return this.state.choices.get(this.receipt.id) ?? newChoice(this.receipt.id);
  }

  get division(): Division {
    this.#division ??= divide(this.receipt, this.choice, this.state);
    return this.#division;
  }

  get title(): string {
    return this.choice.note || USUAL_TITLE;
  }

  get category(): string {
    return this.choice.category ?? USUAL_CATEGORY;
  }

  /** YYYY-MM-DD */
  get usualDate(): string {
    return this.receipt.when.slice(0, 10);
  }

  get everyone(): Name[] {
    return everyoneIn(this.state);
  }

  get hasUndecided(): boolean {
    return Object.values(this.division.people).includes(null);
  }

  /** Why the expense can't be entered as it is divided, or null. */
  get flaw(): string | null {
    return expenseFlaw(this.division, this.state.me, this.state.products);
  }

  get wholeMode(): WholeMode {
    if (this.division.whole) return "amounts";
    const common = this.#isItemized ? null : commonDivision(this.choice, this.division);
    return common?.mode ?? "items";
  }

  /** How the whole expense is divided, or null if it is item by item. */
  get wholeDivision(): LineDivision | null {
    const { whole } = this.division;
    if (whole) return { mode: "amounts", values: whole };
    return this.wholeMode === "items" ? null : commonDivision(this.choice, this.division);
  }

  // --- Step 1

  toggle(line: Line): Promise<void> {
    const wasShared = isShared(this.division.people[line.position], this.state.me);
    const names = wasShared ? [this.state.me] : setOf(this.everyone);
    return this.#save(withLineFor(this.choice, line, names));
  }

  goTo(step: Step): void {
    this.problem = "";
    if (step === 2 && this.hasUndecided) {
      this.problem =
        "Il reste des lignes à décider, marquées d'un trait orange : cochez-les, ou cochez puis décochez-les.";
    } else {
      this.step = step;
    }
    this.#changed();
  }

  /** For all receipts. With the group it is put in, if it is. */
  async changeProduct(
    label: string,
    change: { name: string; share: UsualShare },
    rule: Rule | null,
  ): Promise<void> {
    const receipts = rule ? await readAll("receipts") : [];
    const labels = [...salesOf(receipts).keys()];
    const habits = await changeHabits((all) => {
      const added = rule ? additionTo(all, label, rule, labels).habits : all;
      return { ...added, products: withProduct(added, label, change) };
    });
    this.#setState({ ...this.state, ...habits });
    announceChange();
  }

  /** Forgets what was changed since the receipt was opened. */
  cancel(): Promise<void> {
    return this.#alone(async () => {
      if (this.#initial) {
        await this.#save(this.#initial);
      } else {
        await deleteChoice(this.receipt.id);
        announceChange();
      }
      await this.close();
    });
  }

  /** Nothing is shared: there is no expense. */
  finishWithoutExpense(): Promise<void> {
    return this.#alone(async () => {
      await this.#save({ ...this.choice, status: "done", final: finalOf(this.division.people) });
      await this.close();
    });
  }

  // --- Step 2

  /** Changes what isn't divided: undefined is as usual. */
  set(values: Partial<Pick<Choice, "category" | "payer" | "date">>): Promise<void> {
    return this.#save({ ...this.choice, ...values });
  }

  setTitle(title: string): Promise<void> {
    return this.#save({ ...this.choice, note: title === USUAL_TITLE ? "" : title });
  }

  divideLine(line: Line, edit: Edit): Promise<void> {
    return this.#divideLines([line], edit);
  }

  divideLineIn(mode: Mode, line: Line): Promise<void> {
    return this.#divideLines([line], inMode(mode, this.sharesOf(line)));
  }

  /** What a line costs each person. */
  sharesOf(line: Line): ByName {
    const { people, ways } = this.division;
    return expenseOf([line], people, this.state.me, ways).shares;
  }

  /** A discount is divided as its product again. */
  follow(line: Line): Promise<void> {
    return this.#save(withoutDecision(this.choice, line));
  }

  divideWhole(edit: Edit): Promise<void> {
    const { whole, total, payer } = this.division;
    if (!whole) return this.#divideLines(ownLines(this.choice, this.division), edit);
    const { values } = edit({ mode: "amounts", values: whole }, { amount: total });
    return this.#saveOr("Le total", withWhole(this.choice, values, payer));
  }

  divideWholeIn(mode: WholeMode): Promise<void> {
    const { shares, payer } = this.division;
    const names = Object.keys(this.wholeDivision?.values ?? {});
    this.#isItemized = mode === "items";
    if (mode === "items") return this.#divideLines([], (current) => current); // as they were
    if (mode === "amounts") {
      const amounts = wholeAmounts(names.length ? names : Object.keys(shares), shares);
      return this.#saveOr("Le total", withWhole(this.choice, amounts, payer));
    }
    const edit = inPartsFor(mode, names.length ? names : this.everyone);
    return this.#divideLines(ownLines(this.choice, this.division), edit);
  }

  #divideLines(lines: Line[], edit: Edit): Promise<void> {
    const [line, ...others] = lines;
    const what = !line || others.length ? "Le total" : `« ${lineName(line, this.state.products)} »`;
    return this.#saveOr(
      what,
      withLinesDivided(this.choice, this.division, lines, edit, this.state.me),
    );
  }

  async #saveOr(what: string, choice: Choice | null): Promise<void> {
    if (choice) return this.#save(choice);
    this.problem = `${what} doit être pour une autre personne que vous. Sinon, revenez en arrière pour décocher.`;
    this.#changed();
  }

  // --- The expense

  /** Fixes who each line is for, and keeps the picture. Changes nothing if it can't be made. */
  confirm(): Promise<void> {
    return this.#alone(() => this.#confirm());
  }

  publish(): Promise<void> {
    return this.#alone(async () => {
      if (this.choice.status === "review") await this.#confirm();
      const entry = this.choice.entry ?? { uuid: crypto.randomUUID(), sent: false };
      if (!this.choice.entry) await this.#save({ ...this.choice, entry }); // before sending
      const picture = await this.picture.keep(this.division, this.state.me);
      const { title, division } = this;
      const { category, replaced } = this.choice;
      const isPublished = await publishExpense(
        { uuid: entry.uuid, replaced, title, category, division, picture },
        this.state,
        { tell: (progress) => this.#tell(progress), confirm: (question) => confirm(question) },
      );
      if (!isPublished) return this.#tell("Pas publié.");
      const { lost: _, ...choice } = this.choice;
      await this.#save({ ...choice, status: "done", entry: { uuid: entry.uuid, sent: true } });
      await writeSetting("tried", Date.now()); // it was just read
      this.check.error = "";
      this.#tell("");
    });
  }

  /** The expense was added by hand. */
  markAdded(): Promise<void> {
    return this.#alone(async () => {
      const { lost: _, ...choice } = this.choice;
      await this.#save({ ...choice, status: "done" });
      await this.close();
    });
  }

  reopen(): Promise<void> {
    return this.#alone(async () => {
      const question =
        "La dépense restera dans le Tricount : il faudra l'y supprimer avant de publier à nouveau. Rouvrir ce reçu ?";
      if (this.choice.entry?.sent && !confirm(question)) return;
      const hasPdf = async () => Boolean(await readOne("pdfs", this.receipt.id));
      if (!(await hasPdf())) {
        await askBackground("fetchAgain", this.#row);
        this.notice = await readNewPdfs();
        if (!(await hasPdf())) throw new Error("Le site n'a pas renvoyé le même ticket");
      }
      const choice = reopened(this.choice);
      this.#startAgain();
      this.#initial = choice;
      await this.#save(choice);
    });
  }

  /** The expense as text, to enter it by hand. */
  get expenseText(): string {
    const { total, shares, payer, when } = this.division;
    const date = formatDate(when, { dateStyle: "short" });
    return [
      this.title,
      `${formatEuros(total)}, payé par ${payer}, le ${date}`,
      ...Object.entries(shares).map(([name, cents]) => `${name} : ${formatEuros(cents)}`),
    ].join("\n");
  }

  /** Reads the Tricount, without waiting for the next time the list is opened. */
  async followExpense(): Promise<void> {
    if (this.check.isRunning) return;
    this.check = { ...this.check, isRunning: true };
    this.#changed();
    const error = await askBackground("followExpenses").then(
      () => "",
      (failure: Error) => failure.message,
    );
    this.check = { ...this.check, isRunning: false, error };
    await this.reload();
  }

  close(): Promise<void> {
    return askBackground("closeWindow");
  }

  /** Something was changed by another page of the extension. */
  async reload(): Promise<void> {
    const [state, at] = await Promise.all([loadState(), readSetting("checked")]);
    if (!isReady(state)) return;
    this.check = { ...this.check, at: at ?? null };
    if (
      state.choices.get(this.receipt.id)?.status !== this.state.choices.get(this.receipt.id)?.status
    ) {
      this.#startAgain();
      this.#initial = state.choices.get(this.receipt.id);
    }
    this.#setState(state);
  }

  fail(error: Error): void {
    console.error(error);
    this.#tell(`Erreur : ${error.message}`);
  }

  // --- How it changes

  async #confirm(): Promise<void> {
    const { flaw, division } = this;
    if (flaw) throw new Error(asSentence(flaw));
    if (Object.values(division.shares).some((cents) => cents < 0)) {
      throw new Error(
        "Une part est négative : une remise est sans doute attribuée à la mauvaise personne",
      );
    }
    const picture = await this.picture.make(division, this.state.me);
    const final = finalOf(division.people);
    await this.#save({ ...this.choice, status: "confirmed", final }, picture);
  }

  /** In memory first, so that what is typed is never behind. */
  async #save(choice: Choice, picture?: Blob): Promise<void> {
    if (choice.status !== this.choice.status) this.#startAgain();
    this.problem = "";
    this.#setState({ ...this.state, choices: new Map(this.state.choices).set(choice.id, choice) });
    await saveChoice(choice, picture);
    announceChange();
    if (choice.status === "done") askBackground("receiptDone").catch(console.error);
  }

  #startAgain(): void {
    this.step = 1;
    this.#isItemized = false;
  }

  #setState(state: ReadyState): void {
    this.state = state;
    this.#division = null;
    this.#changed();
  }

  #tell(notice: string): void {
    this.notice = notice;
    this.#changed();
  }

  /** Nothing else can be done meanwhile. What goes wrong is told next to the buttons. */
  async #alone(action: () => Promise<void>): Promise<void> {
    if (this.isBusy) return;
    this.isBusy = true;
    this.problem = "";
    this.#changed();
    try {
      await action();
    } catch (error) {
      console.error(error);
      this.notice = "";
      this.problem = asSentence((error as Error).message);
    } finally {
      this.isBusy = false;
      this.#changed();
    }
  }

  #changed(): void {
    const { status } = this.choice;
    if (status === "review" && !this.division.sharedLines.length) this.step = 1;
    if (status === "review" && this.step === 2 && this.wholeMode === "items")
      this.#isItemized = true;
    this.#onChange();
    if (status === "review") this.#draw();
    this.#updatePreview().catch((error) => this.fail(error));
  }

  #draw(): void {
    if (this.picture.drawn) return;
    this.picture.draw().then(
      () => this.#onChange(),
      (error) => {
        console.error(error);
        this.notice = `Ticket impossible à afficher : ${error.message}.`;
        this.#onChange();
      },
    );
  }

  async #updatePreview(): Promise<void> {
    const { choice, division, picture, state } = this;
    if (!division.sharedLines.length || choice.skipped) return picture.clearPreview();
    if (choice.status === "review" && this.step === 1) return; // it would change at each click
    if (await picture.updatePreview(choice, division, state.me)) this.#onChange();
  }
}
