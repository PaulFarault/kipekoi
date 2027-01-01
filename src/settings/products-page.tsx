import { useRef, useState } from "preact/hooks";
import { additionTo } from "../domain/products/addition.ts";
import type { CatalogProduct } from "../domain/products/catalog.ts";
import type { Habits } from "../domain/products/habits.ts";
import { type UsualShare, withProduct } from "../domain/products/product.ts";
import { newRule, type Rule } from "../domain/products/rules.ts";
import { ProductRow } from "./product-row.tsx";
import { SHARES } from "./share-menu.tsx";
import { Filters, finderOf, Outcome, SearchField, useHabits } from "./use-habits.tsx";

const PAGE = 50;

type Filter = [name: string, isIn: (product: CatalogProduct) => boolean];
const ALL: Filter = ["Tous", () => true];
const GROUP_FILTERS: Filter[] = [
  ALL,
  ["Aucun groupe", ({ rule }) => !rule],
  ["Partage différent", ({ rule, isChosen }) => !!rule && isChosen],
];
const SHARE_FILTERS: Filter[] = [
  ALL,
  ["Partagé", ({ share }) => share === "everyone"],
  ["Pour vous", ({ share }) => share === "payer"],
  ["À choisir", ({ share }) => share === "ask"],
];

interface Props {
  isShown: boolean;
  onOpenGroup(id: string): void;
}

/** All the products, with what is ticked by default for each and why. */
export function ProductsPage({ isShown, onOpenGroup }: Props) {
  const inUse = useHabits(isShown);
  const { habits, products, change } = inUse;
  const [search, setSearch] = useState("");
  const [group, setGroup] = useState(ALL);
  const [usual, setUsual] = useState(ALL);
  const [limit, setLimit] = useState(PAGE);
  const list = useRef<HTMLUListElement>(null);

  const isFound = finderOf(search);
  const searched = products.filter(({ name, label, rule }) =>
    isFound(`${name} ${label} ${rule?.name ?? ""}`),
  );
  const found = searched.filter((product) => group[1](product) && usual[1](product));
  /** Each with what it would display, along with the other filter. */
  const filtersOf = (filters: Filter[], other: Filter, chosen: Filter) => ({
    filters: filters.map(([name, isIn]): [string, number] => [
      name,
      searched.filter((product) => isIn(product) && other[1](product)).length,
    ]),
    chosen: filters.indexOf(chosen),
  });

  /** If a product left the list, the keyboard goes on with the one that takes its place. */
  const goOn = (i: number) =>
    requestAnimationFrame(() => {
      if (document.activeElement !== document.body) return;
      const buttons = list.current?.querySelectorAll<HTMLElement>("button.share") ?? [];
      buttons[Math.min(i, buttons.length - 1)]?.focus();
    });
  const changeProduct = async (
    { label, name, share: old }: CatalogProduct,
    values: { name?: string; share?: UsualShare },
    i: number,
  ) => {
    const before = habits.products[label];
    const { share } = values;
    const isNew = share !== undefined && share !== old;
    await change(
      name,
      (all) => ({ products: withProduct(all, label, values) }),
      isNew
        ? {
            name,
            text: `« ${name} » : ${SHARES[share]} par défaut.`,
            undo: ({ products: { [label]: _, ...others } }) => ({
              products: before ? { ...others, [label]: before } : others,
            }),
          }
        : undefined,
    );
    if (share) goOn(i);
  };
  const labels = products.map(({ label }) => label);
  const move = async ({ label, name }: CatalogProduct, rule: Rule, i: number) => {
    const before = habits;
    const { followers } = additionTo(habits, label, rule, labels);
    const count = followers.length;
    const others = count && ` ${count > 1 ? `${count} autres le suivent` : "Un autre le suit"}.`;
    await change(name, (all) => additionTo(all, label, rule, labels).habits, {
      name,
      text: `« ${name} » est dans « ${rule.name} ».${others || ""}`,
      undo: () => before,
      link: { text: "Voir le groupe", onClick: () => onOpenGroup(rule.id) },
    });
    goOn(i);
  };
  const create = async ({ label, name, share }: CatalogProduct) => {
    const rule = { ...newRule([], share === "ask" ? "everyone" : share), name: "Nouveau groupe" };
    const edit = (all: Habits) => additionTo(all, label, rule, labels).habits;
    if (await change(name, edit)) onOpenGroup(rule.id);
  };
  return (
    <>
      <h1>Articles</h1>
      <p>
        Un article a le <strong>partage par défaut</strong> de son groupe, sauf si vous en
        choisissez un autre ici. Vous pouvez toujours changer sur le ticket.
      </p>
      <SearchField
        text="Chercher un article ou un groupe"
        value={search}
        onInput={(value) => {
          setSearch(value);
          setLimit(PAGE);
        }}
      />
      <Filters
        title="Groupe"
        {...filtersOf(GROUP_FILTERS, usual, group)}
        onChoose={(i) => {
          setGroup(GROUP_FILTERS[i]);
          setLimit(PAGE);
        }}
      />
      <Filters
        title="Partage par défaut"
        {...filtersOf(SHARE_FILTERS, group, usual)}
        onChoose={(i) => {
          setUsual(SHARE_FILTERS[i]);
          setLimit(PAGE);
        }}
      />
      {found.length > 0 && (
        <p class="columns products soft" aria-hidden="true">
          <span>Article</span>
          <span>Groupe</span>
          <span>Partage par défaut</span>
        </p>
      )}
      <ul ref={list} class="rows products">
        {found.slice(0, limit).map((product, i) => (
          <ProductRow
            key={product.label}
            product={product}
            onChange={(values) => changeProduct(product, values, i)}
            rules={habits.rules}
            onMove={(rule) => move(product, rule, i)}
            onCreate={() => create(product)}
          />
        ))}
      </ul>
      <p class="soft" role="status">
        {!found.length &&
          (products.length
            ? "Aucun article."
            : "Vos articles apparaîtront après un premier ticket.")}
      </p>
      {!found.length && searched.length > 0 && (
        <button
          type="button"
          class="link"
          onClick={() => {
            setGroup(ALL);
            setUsual(ALL);
          }}
        >
          Retirer les filtres
        </button>
      )}
      {found.length > limit && (
        <button type="button" onClick={() => setLimit(limit + 2 * PAGE)}>
          Afficher plus d'articles ({found.length - limit})
        </button>
      )}
      <Outcome {...inUse} />
    </>
  );
}
