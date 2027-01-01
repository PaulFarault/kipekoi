import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { productOf, type UsualShare } from "../../domain/products/product.ts";
import { readableName } from "../../domain/products/readable-name.ts";
import { Dialog } from "../../ui/dialog.tsx";
import { GroupSelect } from "../../ui/group-select.tsx";
import type { ReviewModel } from "../review-model.ts";
import { run } from "../sheet.tsx";

interface Props {
  model: ReviewModel;
  label: string;
  onClose(): void;
}

/** The name of a product, and whether it is usually shared. For all receipts. */
export function ProductDialog({ model, label, onClose }: Props) {
  const product = productOf(label, model.state);
  const [name, setName] = useState(product.name);
  const [share, setShare] = useState<UsualShare>(product.share);
  const [rule, setRule] = useState(product.rule);
  const nameField = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => nameField.current?.select(), []);
  return (
    <Dialog id="product" title="Modifier l'article" onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onClose();
          const group = rule?.id === product.rule?.id ? null : rule;
          run(model, () => model.changeProduct(label, { name, share }, group));
        }}
      >
        <h1>Modifier l'article</h1>
        <p class="soft">
          Sur le ticket : <code>{label}</code>
        </p>
        <label>
          Nom
          <input
            ref={nameField}
            maxLength={80}
            autocomplete="off"
            value={name}
            onInput={(e) => setName(e.currentTarget.value)}
          />
        </label>
        <p class="soft">
          Nom par défaut : <span>{readableName(label)}</span>{" "}
          <button
            class="link"
            type="button"
            onClick={() => {
              setName(readableName(label));
              nameField.current?.focus();
            }}
          >
            Reprendre
          </button>
        </p>
        <div class="group">
          Groupe
          <GroupSelect
            name={name}
            rule={rule}
            rules={model.state.rules}
            onChange={(chosen) => {
              setRule(chosen);
              setShare(chosen.share);
            }}
          />
        </div>
        <label class="check">
          <input
            type="checkbox"
            checked={share === "everyone"}
            indeterminate={share === "ask"} // left so, it is asked again each time
            onChange={(e) => setShare(e.currentTarget.checked ? "everyone" : "payer")}
          />
          {" Partager par défaut"}
        </label>
        <p class="soft">Pour les tickets où vous n'avez pas encore coché ou décoché cet article.</p>
        <div class="actions">
          <button type="submit" class="main">
            Enregistrer
          </button>
          <button type="button" onClick={onClose}>
            Annuler
          </button>
        </div>
      </form>
    </Dialog>
  );
}
