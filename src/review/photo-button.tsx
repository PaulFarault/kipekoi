import type { ScreenProps } from "./review.tsx";

/** What others will see of the receipt, in small: opens it. */
export function PhotoButton({ model, onOpen }: ScreenProps) {
  const { preview } = model.picture;
  return (
    <button
      type="button"
      class="square photo"
      title="Voir la photo jointe"
      aria-label="Voir la photo jointe"
      onClick={() => onOpen({ kind: "photo" })}
    >
      {preview && "url" in preview && <img src={preview.url} alt="" />}
    </button>
  );
}
