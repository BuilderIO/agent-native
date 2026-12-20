import { useEffect, useState } from "react";

import { useShellSettled } from "../../shell-ready";
import { at } from "./films/kit/data";
import { appGroups, type App } from "./store-content";

type Players = Record<"change" | "mod", readonly App[]>;

function category({ id }: App) {
  if (id === "zen") return "zen";
  const group = appGroups.find((group) =>
    group.ids.some((item) => item === id),
  );
  return group?.id === "creative" || group?.id === "develop"
    ? group.id
    : "other";
}

// Draw a category first so a growing pool of creative films doesn't crowd out Zen or developer tools.
function pick(apps: readonly App[], draw: number, avoid?: App) {
  const different = apps.filter((app) => app.id !== avoid?.id);
  const available = different.length ? different : apps;
  const groups: Record<string, App[]> = {};
  for (const app of available) (groups[category(app)] ??= []).push(app);
  if (avoid && Object.keys(groups).length > 1) delete groups[category(avoid)];

  const tickets = Object.entries(groups).flatMap(([group, pool]) =>
    group === "other" ? [pool] : [pool, pool, pool],
  );
  const position = draw * tickets.length;
  const pool = at(tickets, Math.floor(position));
  const app = at(pool, Math.floor((position % 1) * pool.length));
  return apps.indexOf(app);
}

export function selectHomeFilmOpeners(
  { change, mod }: Players,
  changeDraw: number,
  modDraw: number,
) {
  const first = pick(
    change,
    changeDraw,
    mod.length === 1 ? at(mod, 0) : undefined,
  );
  return { change: first, mod: pick(mod, modDraw, at(change, first)) };
}

export function useHomeFilmSelection(opener: number, inView: boolean) {
  const settled = useShellSettled();
  const [selected, select] = useState<number | null>(null);
  const index = selected ?? (settled ? opener : 0);

  // A restored scroll position or an early tab click can beat hydration.
  useEffect(() => {
    if (inView) select((current) => current ?? index);
  }, [inView, index]);

  return { index, select, started: selected !== null };
}
