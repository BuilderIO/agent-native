export const MAIL_SNIPPETS_LAB_KEY = "mail-2.snippets";

const SNIPPETS_SETTINGS_PATH =
  /\/settings\/mail-settings-snippets(?:\/|\?|["#]|$)/;
const SNIPPETS_LIBRARY_SELECTOR = ".mail2-snippet-library";

export function needsMailSnippetsLab(target: {
  app: string;
  path?: string;
  steps?: unknown[];
  verify?: unknown[];
}): boolean {
  if (target.app !== "mail-2") return false;
  const declared = JSON.stringify([target.path, target.steps, target.verify]);
  return (
    SNIPPETS_SETTINGS_PATH.test(declared) ||
    declared.includes(SNIPPETS_LIBRARY_SELECTOR)
  );
}

export type SnippetsLabPlan =
  | { enable: false }
  // `restore` is the `enabled` value that returns the preference to how it was.
  | { enable: true; restore: boolean | null };

export function planSnippetsLab(
  labStates: Record<string, unknown>,
  { readOnly = false }: { readOnly?: boolean } = {},
): SnippetsLabPlan {
  const state = Object.hasOwn(labStates, MAIL_SNIPPETS_LAB_KEY)
    ? (labStates[MAIL_SNIPPETS_LAB_KEY] as Record<string, unknown> | undefined)
    : undefined;
  if (!state || typeof state !== "object" || "error" in state) {
    throw new Error(`lab ${MAIL_SNIPPETS_LAB_KEY} state is unavailable`);
  }
  if (state.enabled === true) return { enable: false };
  if (state.enabled !== false) {
    throw new Error(`lab ${MAIL_SNIPPETS_LAB_KEY} state is unreadable`);
  }
  if (readOnly) {
    throw new Error(
      `lab ${MAIL_SNIPPETS_LAB_KEY} is disabled and a read-only target cannot enable it; enable it first or use a write target`,
    );
  }
  const legacyLab = Object.entries(labStates).find(
    ([key, value]) =>
      key !== MAIL_SNIPPETS_LAB_KEY &&
      value !== null &&
      typeof value === "object" &&
      "source" in value &&
      value.source === "legacy",
  );
  if (legacyLab) {
    throw new Error(
      `lab ${MAIL_SNIPPETS_LAB_KEY} cannot be enabled while lab ${legacyLab[0]} uses a legacy state`,
    );
  }
  switch (state.source) {
    case "choice":
      return { enable: true, restore: false };
    case "default":
      return { enable: true, restore: null };
    default:
      throw new Error(
        `lab ${MAIL_SNIPPETS_LAB_KEY} is disabled by source "${String(state.source)}" and cannot be enabled and restored safely`,
      );
  }
}
