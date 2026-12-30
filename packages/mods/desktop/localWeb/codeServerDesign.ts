import { modernWorkbenchMod } from "./codeServerDesignModern.ts";
import { verticalTabsMod } from "./codeServerDesignVerticalTabs.ts";
import type { LocalWebMod } from "./types.ts";

export const codeServerDesignMods: readonly LocalWebMod[] = [
  modernWorkbenchMod,
  verticalTabsMod,
];
