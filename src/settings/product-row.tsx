import { useState } from "preact/hooks";
import { formatDate, formatEuros } from "../domain/format.ts";
import type { CatalogProduct } from "../domain/products/catalog.ts";
import type { UsualShare } from "../domain/products/product.ts";
import type { Rule } from "../domain/products/rules.ts";
import { GroupSelect } from "../ui/group-select.tsx";
import { SHARES, ShareMenu } from "./share-menu.tsx";

interface Props {
  product: CatalogProduct;
  rules: Rule[];
  onChange(values: { name?: string; share?: UsualShare }): Promise<void>;
  onMove(rule: Rule): void;
  /** To put it in a new group. */
  onCreate(): void;
}

export function ProductRow({ product, rules, onChange, onMove, onCreate }: Props) {
  const { label, name, share, rule, isChosen } = product;
  const [typed, setTyped] = useState<string | null>(null); // until it is saved
  return (
    <li>
      <div>
        <input
          maxLength={80}
          autocomplete="off"
          spellcheck={false}
          aria-label={`Nom de ${label}`}
          title={`Sur le ticket : ${label}. Cliquez pour renommer, videz pour reprendre le nom d'origine.`}
          value={typed ?? name}
          onInput={(e) => setTyped(e.currentTarget.value)}
          onChange={async (e) => {
            await onChange({ name: e.currentTarget.value });
            setTyped(null);
          }}
          onKeyDown={(e) => {
            if (e.isComposing) return;
            if (e.key === "Escape") {
              e.currentTarget.value = name; // at once: nothing to save when leaving it
              setTyped(null);
            }
            if (e.key === "Enter" || e.key === "Escape") e.currentTarget.blur();
          }}
        />
        {product.last && (
          <p class="soft">
            <span title={lastSale(product)}>
              {product.receiptCount > 1 ? `${product.receiptCount} tickets` : "1 ticket"}
            </span>
          </p>
        )}
      </div>
      <GroupSelect name={name} rule={rule} rules={rules} onChange={onMove} onCreate={onCreate} />
      <div>
        <ShareMenu name={name} state={share} onChange={(chosen) => onChange({ share: chosen })} />
        {isChosen && rule && (
          <button
            type="button"
            class="link as-group"
            title={`« ${rule.name} » : ${SHARES[rule.share]} par défaut`}
            onClick={() => onChange({ share: rule.share })}
          >
            Faire comme le groupe
          </button>
        )}
      </div>
    </li>
  );
}

function lastSale({ last }: CatalogProduct): string {
  if (!last) return "";
  const { unitPrice, unit } = last.item;
  const price = `${formatEuros(unitPrice)}${unit === "kg" ? "/kg" : ""}`;
  return `La dernière fois : ${price}, le ${formatDate(last.when, { dateStyle: "short" })}.`;
}
