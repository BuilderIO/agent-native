import { outsideApp } from "./guides";
import { alternatives } from "./store-alternatives-data";
import { pilotIds, productIcon } from "./store-community-data";
import { storeApps } from "./store-content";

const aliases: Partial<Record<string, string>> = {
  "PhotoCraft web": "PhotoCraft",
  "Photoshop desktop": "Photoshop",
  Mermaid: "Mermaid Live Editor",
  "code-server (browser editor)": "VS Code (OSS)",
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
  const product = aliases[name] ?? name;
  const id = pilotIds[product];
  const app = storeApps.find(
    (a) => a.name === product || a.name === product + " Browser",
  );
  const guide = alternatives.find((g) => g.name === product);
  const outside = outsideApp(product);
  const icon = id
    ? productIcon(id)
    : app
      ? "icons/" + app.icon
      : guide
        ? "brands/" + guide.slug + ".png"
        : outside
          ? "icons/" + outside.icon
          : undefined;
  if (!icon) return <span>{label}</span>;
  const size = compact ? 16 : 20;
  return (
    <span
      className={
        "inline-flex max-w-full items-center gap-1.5 align-middle " +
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
        className={
          (compact ? "size-4 " : "size-5 ") +
          "shrink-0 rounded-[20%] object-contain"
        }
      />
      {label}
    </span>
  );
}
