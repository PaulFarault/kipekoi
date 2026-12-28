import { useEffect, useRef, useState } from "preact/hooks";
import { type CatalogProduct, type CatalogSection, catalogOf } from "../domain/products/catalog.ts";
import {
  type Products,
  productOf,
  type UsualShare,
  withoutProduct,
  withProduct,
} from "../domain/products/product.ts";
import { announceChange } from "../messages.ts";
import { changeProducts, loadState } from "../storage/app-state.ts";
import { readAll } from "../storage/database.ts";
import { ProductRow, SHARES } from "./product-row.tsx";

interface Search {
  text: string;
  share: UsualShare | null;
}

/** What is known of each product, by category, to change it for all receipts. */
export function ProductsPage({ isShown }: { isShown: boolean }) {
  const [catalog, setCatalog] = useState<CatalogSection[] | null>(null);
  const [search, setSearch] = useState<Search>({ text: "", share: null });
  // The labels found. One whose share is changed stays displayed until the next search.
  const [found, setFound] = useState(new Set<string>());
  const [error, setError] = useState("");

  const latestSearch = useRef(search); // it may change while loading
  const searchFor = (change: Partial<Search>) => {
    latestSearch.current = { ...latestSearch.current, ...change };
    setSearch(latestSearch.current);
    setFound(labelsFound(catalog ?? [], latestSearch.current));
  };
  const load = async () => {
    const [{ products }, receipts] = await Promise.all([loadState(), readAll("receipts")]);
    const sections = catalogOf(products, receipts);
    setCatalog(sections);
    setFound(labelsFound(sections, latestSearch.current));
  };
  useEffect(() => {
    if (!isShown) return;
    const reload = () => {
      if (document.hidden) return;
      load().catch((failure) => {
        console.error(failure);
        setError(`Produits illisibles : ${failure.message}.`);
      });
    };
    reload();
    // Receipts may have been sorted in another tab.
    document.addEventListener("visibilitychange", reload);
    return () => document.removeEventListener("visibilitychange", reload);
  }, [isShown]);

  const change = async (product: CatalogProduct, edit: (products: Products) => Products) => {
    setError("");
    try {
      const products = await changeProducts(edit);
      setCatalog((sections) => sections && withProductAgain(sections, product.label, products));
      announceChange();
    } catch (failure) {
      console.error(failure);
      setError(`« ${product.name} » n'a pas pu être modifié : ${(failure as Error).message}.`);
    }
  };

  const sections = catalog ?? [];
  return (
    <>
      <h1>Produits</h1>
      <p>
        Les articles de vos tickets. Ce que vous changez ici vaut pour tous les tickets, sauf les
        articles déjà cochés ou décochés à la main et les tickets terminés.
      </p>
      <input
        id="search"
        type="search"
        placeholder="Nom, code ou catégorie"
        aria-label="Chercher un produit"
        autocomplete="off"
        spellcheck={false}
        value={search.text}
        onInput={(e) => searchFor({ text: e.currentTarget.value })}
      />
      <ShareFilter share={search.share} onChoose={(share) => searchFor({ share })} />
      <p id="count" class="soft" role="status">
        {catalog && countText(catalog, found.size)}
      </p>
      <p class="error" role="alert">
        {error}
      </p>
      <div id="list">
        {sections.map(({ category, products }) => (
          <section key={category} hidden={!products.some(({ label }) => found.has(label))}>
            <h2>{category}</h2>
            <ul>
              {products.map((product) => (
                <ProductRow
                  key={product.label}
                  product={product}
                  isHidden={!found.has(product.label)}
                  onChange={(values) =>
                    change(product, (all) => withProduct(all, product.label, values))
                  }
                  onReset={() => change(product, (all) => withoutProduct(all, product.label))}
                />
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}

interface ShareFilterProps {
  share: UsualShare | null;
  onChoose(share: UsualShare | null): void;
}

function ShareFilter({ share, onChoose }: ShareFilterProps) {
  const options = [[null, "Tous"], ...Object.entries(SHARES)] as [UsualShare | null, string][];
  return (
    <fieldset id="filter" class="segments">
      <legend>Partage par défaut</legend>
      {options.map(([value, text]) => (
        <label key={text}>
          <input
            type="radio"
            name="split"
            value={value ?? ""}
            checked={value === share}
            onChange={() => onChoose(value)}
          />
          {text}
        </label>
      ))}
    </fieldset>
  );
}

const plain = (text: string): string =>
  text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replaceAll("œ", "oe")
    .replaceAll("Œ", "OE")
    .toLowerCase();

function labelsFound(sections: CatalogSection[], { text, share }: Search): Set<string> {
  const words = plain(text).split(/\s+/).filter(Boolean);
  const isFound = (product: CatalogProduct) => {
    const content = plain(`${product.name} ${product.label} ${product.category}`);
    return (!share || product.share === share) && words.every((word) => content.includes(word));
  };
  const products = sections.flatMap((section) => section.products);
  return new Set(products.filter(isFound).map(({ label }) => label));
}

function countText(sections: CatalogSection[], count: number): string {
  if (!sections.length) return "Les articles apparaîtront ici après votre premier ticket ventilé.";
  if (!count) return "Aucun produit trouvé.";
  return count === 1 ? "1 produit" : `${count} produits`;
}

/** At the same place, even if its name is another one. */
const withProductAgain = (
  sections: CatalogSection[],
  label: string,
  products: Products,
): CatalogSection[] =>
  sections.map((section) => ({
    ...section,
    products: section.products.map((product) =>
      product.label === label ? { ...product, ...productOf(label, products) } : product,
    ),
  }));
