import { pilotIds, productIcon } from "./store-community-data";

const officeIcons: Partial<Record<string, string>> = {
  GridCraft: "icons/gridcraft.png",
  WordCraft: "icons/wordcraft.png",
  DeckCraft: "icons/deckcraft.png",
};

export function EditorLabel({
  name,
  label = name,
  compact = false,
}: {
  name: string;
  label?: string;
  compact?: boolean | "inline";
}) {
  const id = pilotIds[name];
  const icon = id ? productIcon(id) : officeIcons[name];
  if (!icon) throw new Error("Missing editor icon for " + name);
  const size = compact ? 16 : 20;
  return (
    <span
      className={
        "inline-flex max-w-full items-center justify-center gap-1.5 align-middle " +
        (compact === true ? "flex-col sm:flex-row" : "")
      }
    >
      <img
        src={"/store-preview/" + icon}
        alt=""
        loading="lazy"
        decoding="async"
        width={size}
        height={size}
        className="shrink-0 rounded-[20%] object-contain"
        style={{ width: size, height: size }}
      />
      <span>{label}</span>
    </span>
  );
}
