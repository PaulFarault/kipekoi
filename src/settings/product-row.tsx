import { useRef, useState } from "preact/hooks";
import { formatDate, formatEuros } from "../domain/format.ts";
import type { CatalogProduct } from "../domain/products/catalog.ts";
import type { UsualShare } from "../domain/products/product.ts";

export const SHARES: Record<UsualShare, string> = {
  everyone: "À partager",
  payer: "Pour moi",
  ask: "À choisir",
};

interface Props {
  product: CatalogProduct;
  isHidden: boolean;
  onChange(values: { name?: string; share?: UsualShare }): Promise<void>;
  onReset(): Promise<void>;
}

export function ProductRow({ product, isHidden, onChange, onReset }: Props) {
  const { label, name, share, isChanged } = product;
  const field = useRef<HTMLInputElement>(null);
  const [typed, setTyped] = useState<string | null>(null); // until it is saved
  return (
    <li hidden={isHidden}>
      <div>
        <input
          ref={field}
          maxLength={80}
          autocomplete="off"
          spellcheck={false}
          aria-label={`Nom de ${label}`}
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
        <p class="soft">
          <code>{label}</code>
          <span>{lastSale(product)}</span>
        </p>
      </div>
      <select
        aria-label={`Partage de ${name}`}
        value={share}
        onChange={(e) => onChange({ share: e.currentTarget.value as UsualShare })}
      >
        {Object.entries(SHARES).map(([value, text]) => (
          <option key={value} value={value} selected={value === share}>
            {text}
          </option>
        ))}
      </select>
      <button
        type="button"
        class={isChanged ? "reset" : "reset unused"}
        title="Revenir au nom et au partage par défaut"
        aria-label={`Valeurs par défaut pour ${name}`}
        onClick={async () => {
          await onReset();
          field.current?.focus();
        }}
      >
        ↺
      </button>
    </li>
  );
}

function lastSale({ receiptCount, last }: CatalogProduct): string {
  if (!last) return "";
  const { unitPrice, unit } = last.item;
  const price = `${formatEuros(unitPrice)}${unit === "kg" ? "/kg" : ""}`;
  const count = receiptCount > 1 ? `, sur ${receiptCount} tickets` : "";
  return `${price} le ${formatDate(last.when, { dateStyle: "short" })}${count}`;
}
