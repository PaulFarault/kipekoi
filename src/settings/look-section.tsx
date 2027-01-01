import { useEffect, useState } from "preact/hooks";
import { announceChange } from "../messages.ts";
import { readSetting, type Settings, writeSetting } from "../storage/settings.ts";
import { applyCard, applyColor } from "../ui/apply-look.ts";
import {
  CARDS,
  type Card,
  COLORS,
  DEFAULT_CARD,
  DEFAULT_COLOR,
  iconOf,
  isTooLight,
} from "../ui/look.ts";

export function LookSection() {
  const [color, setColor] = useState(DEFAULT_COLOR);
  const [card, setCard] = useState<Card>(DEFAULT_CARD);
  const [error, setError] = useState("");
  useEffect(() => {
    Promise.all([readSetting("color"), readSetting("card")])
      .then(([savedColor, savedCard]) => {
        setColor(savedColor ?? DEFAULT_COLOR);
        setCard(savedCard ?? DEFAULT_CARD);
      })
      .catch(console.error);
  }, []);

  const save = async <K extends "color" | "card">(key: K, value: Settings[K]) => {
    setError("");
    try {
      await writeSetting(key, value);
      announceChange();
    } catch (failure) {
      console.error(failure);
      setError(`Ce choix n'a pas pu être enregistré : ${(failure as Error).message}.`);
    }
  };
  const show = (chosen: string) => {
    setColor(chosen);
    applyColor(chosen);
  };
  const isOwn = !Object.values(COLORS).includes(color);
  return (
    <section>
      <h2>Apparence</h2>
      <fieldset class="looks">
        <legend>Couleur principale</legend>
        {Object.entries(COLORS).map(([name, value]) => (
          <label key={value} title={name}>
            <input
              type="radio"
              name="color"
              aria-label={name}
              checked={color === value}
              onChange={() => {
                show(value);
                save("color", value);
              }}
            />
            <i class="color" style={{ background: value }} />
          </label>
        ))}
        <label class={isOwn ? "own chosen" : "own"} title="Une autre couleur">
          <input
            type="color"
            aria-label="Une autre couleur"
            value={color}
            onInput={(e) => show(e.currentTarget.value)}
            onChange={(e) => save("color", e.currentTarget.value)}
          />
          <i class="color" style={isOwn ? { background: color } : undefined} />
        </label>
      </fieldset>
      <p class="warning" role="status">
        {isTooLight(color) && "Avec cette couleur, certains textes seront difficiles à lire."}
      </p>
      <fieldset class="looks">
        <legend>Icône de l'extension</legend>
        {Object.entries(CARDS).map(([key, { name }]) => (
          <label key={key} title={name}>
            <input
              type="radio"
              name="card"
              aria-label={name}
              checked={card === key}
              onChange={() => {
                setCard(key as Card);
                applyCard(key as Card);
                save("card", key as Card);
              }}
            />
            <img src={iconOf(key as Card)} alt="" width="36" height="36" />
          </label>
        ))}
      </fieldset>
      <p class="error" role="alert">
        {error}
      </p>
    </section>
  );
}
