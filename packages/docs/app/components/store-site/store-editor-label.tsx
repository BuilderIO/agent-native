import { outsideApp } from "./guides";
import { alternatives } from "./store-alternatives-data";
import { pilotIds, productIcon } from "./store-community-data";
import { storeApps } from "./store-content";
import { EvenIcon } from "./store-even-icon";

const aliases: Partial<Record<string, string>> = {
  "PhotoCraft web": "PhotoCraft",
  "Photoshop desktop": "Photoshop",
  Mermaid: "Mermaid Live Editor",
  ONLYOFFICE: "ONLYOFFICE Document Editor",
  "Sibelius First": "Sibelius",
  "Univer Sheets Core": "Univer Sheets",
};
const edition =
  / (?:for (?:Mac|Windows|Linux)|(?:Mac|Windows|Linux) app|\((?:Mac|Windows|Linux)\)|Desktop|CLI)$/;

function iconOf(product: string) {
  const id = pilotIds[product];
  const app = storeApps.find(
    (a) => a.name === product || a.name === product + " Browser",
  );
  const guide = alternatives.find((g) => g.name === product);
  const outside = outsideApp(product);
  return id
    ? productIcon(id)
    : app
      ? "icons/" + app.icon
      : guide
        ? "brands/" + guide.slug + ".png"
        : outside
          ? "icons/" + outside.icon
          : undefined;
}

export function EditorLabel({
  name,
  label = name,
  compact = false,
}: {
  name: string;
  label?: string;
  compact?: boolean | "inline";
}) {
  // An edition has the icon of its app, unless it has one of its own.
  const icon =
    iconOf(aliases[name] ?? name) ?? iconOf(name.replace(edition, ""));
  if (!icon) return <span>{label}</span>;
  return (
    <span
      className={
        "inline-flex max-w-full items-center gap-1.5 align-middle " +
        (compact === true ? "flex-col sm:flex-row" : "")
      }
    >
      <EvenIcon src={"/store-preview/" + icon} size={compact ? 16 : 20} />
      {label}
    </span>
  );
}
