import { useEffect, useRef, useState } from "preact/hooks";
import type { CatalogProduct } from "../domain/products/catalog.ts";
import { withoutRule, withRule, withUsualRules } from "../domain/products/habits.ts";
import type { UsualShare } from "../domain/products/product.ts";
import { newRule, type Rule } from "../domain/products/rules.ts";
import { SHARES, ShareMenu } from "./share-menu.tsx";
import { Filters, finderOf, Outcome, SearchField, useHabits } from "./use-habits.tsx";
import { WordsField } from "./words-field.tsx";

const FILTERS: [name: string, isIn: (rule: Rule) => boolean][] = [
  ["Tous", () => true],
  ["Partagé", ({ share }) => share === "everyone"],
  ["Pour vous", ({ share }) => share === "payer"],
];

interface Props {
  isShown: boolean;
  /** The group to open once it is there. */
  target: string | null;
  onTargetShown(): void;
  onOpenGroup(id: string): void;
}

/** The groups: what they look for, and what they tick by default. */
export function GroupsPage({ isShown, target, onTargetShown, onOpenGroup }: Props) {
  const inUse = useHabits(isShown);
  const { habits, products, change } = inUse;
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState(0);
  const list = useRef<HTMLUListElement>(null);
  const [opened, setOpened] = useState<string | null>(null);

  useEffect(() => {
    if (!isShown || !target || !habits.rules.some(({ id }) => id === target)) return;
    setSearch("");
    setFilter(0);
    setOpened(target);
    onTargetShown();
    requestAnimationFrame(() => {
      const row = rowOf(target);
      row?.scrollIntoView({ block: "center" });
      row?.querySelector<HTMLInputElement>("input")?.select();
    });
  }, [isShown, target, habits]);

  const productsOf = Map.groupBy(products, ({ rule }) => rule?.id);
  const isFound = finderOf(search);
  const searched = habits.rules
    .filter(({ name, words }) => isFound(`${name} ${words.join(" ")}`))
    .toSorted((a, b) => a.name.localeCompare(b.name, "fr"));
  const found = searched.filter(FILTERS[filter][1]);

  /** If a group left the list, the keyboard goes on with the one that takes its place. */
  const goOn = (i: number) =>
    requestAnimationFrame(() => {
      if (document.activeElement !== document.body) return;
      const buttons = list.current?.querySelectorAll<HTMLElement>("button.share") ?? [];
      buttons[Math.min(i, buttons.length - 1)]?.focus();
    });
  const changeShare = async (rule: Rule, share: UsualShare, i: number) => {
    const before = habits;
    await change(rule.name, (all) => withRule(all, { ...rule, share }), {
      name: rule.name,
      text: `Groupe « ${rule.name} » : ${SHARES[share]} par défaut.`,
      undo: () => before,
    });
    goOn(i);
  };
  const remove = async (rule: Rule, i: number) => {
    const before = habits;
    await change(rule.name, (all) => withoutRule(all, rule), {
      name: rule.name,
      text: `Groupe « ${rule.name} » supprimé.`,
      undo: () => before,
    });
    goOn(i);
  };
  const create = async () => {
    const rule = { ...newRule([], "everyone"), name: "Nouveau groupe" };
    if (await change(rule.name, (all) => withRule(all, rule))) onOpenGroup(rule.id);
  };
  const restore = () => {
    const before = habits;
    const labels = products.map(({ label }) => label);
    const name = "Groupes de départ";
    change(name, (all) => withUsualRules(all, labels), {
      name,
      text: "Groupes de départ repris.",
      undo: () => before,
    });
  };
  return (
    <>
      <h1>Groupes d'articles</h1>
      <p>
        Un groupe reconnaît ses articles à des mots de leur nom, et leur donne son{" "}
        <strong>partage par défaut</strong>. Vous pouvez toujours changer sur le ticket.
      </p>
      <div class="toolbar">
        <SearchField text="Chercher un groupe ou un mot" value={search} onInput={setSearch} />
        <button type="button" onClick={create}>
          Nouveau groupe
        </button>
      </div>
      <Filters
        title="Partage par défaut"
        filters={FILTERS.map(([name, isIn]) => [name, searched.filter(isIn).length])}
        chosen={filter}
        onChoose={setFilter}
      />
      {found.length > 0 && (
        <p class="columns soft" aria-hidden="true">
          <span>Groupe</span>
          <span>Partage par défaut</span>
        </p>
      )}
      <ul ref={list} class="rows">
        {found.map((rule, i) => (
          <GroupRow
            key={rule.id}
            rule={rule}
            products={productsOf.get(rule.id) ?? []}
            isOpen={opened === rule.id}
            onToggle={() => setOpened(opened === rule.id ? null : rule.id)}
            onEdit={(values) => change(rule.name, (all) => withRule(all, { ...rule, ...values }))}
            onRemove={() => remove(rule, i)}
            onShare={(share) => changeShare(rule, share, i)}
          />
        ))}
      </ul>
      <p class="soft" role="status">
        {!found.length && "Aucun groupe."}
      </p>
      {!search.trim() && (
        <p class="soft place">
          Un groupe de départ a été supprimé ou trop modifié ?{" "}
          <button type="button" class="link" onClick={restore}>
            Reprendre les groupes de départ
          </button>{" "}
          Vos propres groupes et vos partages par défaut ne changent pas.
        </p>
      )}
      <Outcome {...inUse} />
    </>
  );
}

const rowOf = (id: string) => document.getElementById(`group-${id}`);

interface RowProps {
  rule: Rule;
  products: CatalogProduct[];
  isOpen: boolean;
  onToggle(): void;
  onShare(share: UsualShare): void;
  /** Saved at once, as all the rest. */
  onEdit(values: { name?: string; words?: string[] }): void;
  onRemove(): void;
}

function GroupRow(props: RowProps) {
  const { rule, products, isOpen, onToggle, onShare, onEdit, onRemove } = props;
  const { id, name, words, share } = rule;
  const { length } = products;
  const different = products.filter(({ isChosen }) => isChosen).length;
  return (
    <li id={`group-${id}`}>
      <button type="button" class="open" aria-expanded={isOpen} onClick={onToggle}>
        <span>
          <strong>{name}</strong>
          {length > 0 && (
            <span class="soft">
              {length > 1 ? `${length} articles` : "1 article"}
              {different > 0 && `, dont ${different} au partage différent`}
            </span>
          )}
        </span>
        {!isOpen && <span class="soft words">{words.join(", ")}</span>}
      </button>
      <ShareMenu name={name} state={share} isGroup onChange={onShare} />
      {isOpen && (
        <div class="content">
          <label>
            Nom
            <input
              maxLength={40}
              autocomplete="off"
              value={name}
              onChange={(e) => {
                const typed = e.currentTarget.value.trim();
                if (typed) onEdit({ name: typed });
                else e.currentTarget.value = name;
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.isComposing) e.currentTarget.blur();
              }}
            />
          </label>
          <div>
            <p class="soft">Reconnaît les articles dont le nom contient</p>
            <WordsField words={words} onChange={(changed) => onEdit({ words: changed })} />
          </div>
          <p class="soft names">
            {length
              ? products
                  .map((p) => p.name + (p.isChosen ? " (différent du groupe)" : ""))
                  .join(", ")
              : "Aucun de vos articles pour l'instant."}
          </p>
          <button type="button" class="link remove" onClick={onRemove}>
            Supprimer le groupe
          </button>
        </div>
      )}
    </li>
  );
}
