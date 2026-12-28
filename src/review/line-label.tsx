import { lineName } from "../domain/flaws.ts";
import type { Products } from "../domain/products/product.ts";
import type { Line } from "../domain/receipt.ts";

/** The readable name of a line, and its quantity if it isn't one. */
export function LineLabel({ line, products }: { line: Line; products: Products }) {
  return (
    <>
      {lineName(line, products)}
      <span class="soft">{quantityOf(line)}</span>
    </>
  );
}

function quantityOf(line: Line): string {
  if (line.kind === "discount") return "";
  if (line.unit === "kg") return ` ${line.quantity.toLocaleString("fr-FR")} kg`;
  return line.quantity > 1 ? ` × ${line.quantity}` : "";
}
