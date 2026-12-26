type ModDescriptor = {
  readonly id:
    | "original-tabs"
    | "agent-mentions"
    | "independent-theme"
    | "color-variants"
    | "photo-fill"
    | "photo-copy";
  readonly kind: "runtime-asset";
  readonly defaultOn: boolean;
  readonly inverted: boolean;
  readonly supports: (appId: string) => boolean;
};

export function createRuntimeMods(matchesTheme: (appId: string) => boolean) {
  // Keep the original stored flag polarity, including prior opt-outs.
  const runtimeMods = {
    tabs: {
      id: "original-tabs",
      kind: "runtime-asset",
      defaultOn: false,
      inverted: true,
      supports: (appId) => appId === "figcraft",
    },
    mentions: {
      id: "agent-mentions",
      kind: "runtime-asset",
      defaultOn: false,
      inverted: false,
      supports: (appId) => appId === "figcraft" || appId === "photocraft",
    },
    colorVariants: {
      id: "color-variants",
      kind: "runtime-asset",
      defaultOn: false,
      inverted: false,
      supports: (appId) => appId === "figcraft",
    },
    photoFill: {
      id: "photo-fill",
      kind: "runtime-asset",
      defaultOn: false,
      inverted: false,
      supports: (appId) => appId === "photocraft",
    },
    photoCopy: {
      id: "photo-copy",
      kind: "runtime-asset",
      defaultOn: false,
      inverted: false,
      supports: (appId) => appId === "figcraft",
    },
    theme: {
      id: "independent-theme",
      kind: "runtime-asset",
      defaultOn: true,
      inverted: true,
      supports: (appId) => appId === "t3" || matchesTheme(appId),
    },
  } as const satisfies Record<string, ModDescriptor>;

  function hasEditorRecommendations(appId: string) {
    return Object.values(runtimeMods).some(
      (mod) => mod !== runtimeMods.theme && mod.supports(appId),
    );
  }

  function defaultMods(appId: string): string[] {
    return Object.values(runtimeMods)
      .filter((mod) => mod.defaultOn !== mod.inverted && mod.supports(appId))
      .map((mod) => mod.id);
  }

  function runtimeModEnabled(mod: ModDescriptor, flags: readonly string[]) {
    return flags.includes(mod.id) !== mod.inverted;
  }

  function editorTheme(flags: readonly string[]): EditorTheme {
    if (flags.includes(runtimeMods.theme.id)) return "own";
    return flags.includes("match-theme") ? "match" : "default";
  }

  function withEditorTheme(flags: readonly string[], theme: EditorTheme) {
    const mods = flags.filter(
      (flag) => flag !== runtimeMods.theme.id && flag !== "match-theme",
    );
    if (theme !== "default")
      mods.push(theme === "own" ? runtimeMods.theme.id : "match-theme");
    return mods;
  }

  return {
    runtimeMods,
    hasEditorRecommendations,
    defaultMods,
    runtimeModEnabled,
    editorTheme,
    withEditorTheme,
  };
}
export type EditorTheme = "default" | "own" | "match";
