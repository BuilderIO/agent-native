export interface ExperienceMod {
  flag: { key: string };
  onByDefault: boolean;
}

export function modsPinnedOff(): boolean {
  return process.env.AGENT_NATIVE_MODS === "off";
}

export function applyMods(
  values: Readonly<Record<string, boolean>>,
  mods: readonly ExperienceMod[],
  enabled: boolean,
  preferences?: Readonly<Record<string, boolean>>,
): Record<string, boolean> {
  const next = { ...values };
  for (const { flag, onByDefault } of mods) {
    next[flag.key] =
      enabled &&
      (preferences?.[flag.key] ?? (onByDefault || values[flag.key] === true));
  }
  return next;
}
