const SUGGESTED = 'section[aria-label="Suggested templates"]';

export const DECKS_HOME_READ_ONLY_TARGET = {
  app: "decks-2",
  write: "none",
  path: "/",
  steps: [
    { goto: "/" },
    { expectVisible: 'role=heading[name="Any raw material will do"]' },
    { action: "list-folders", input: { limit: 500 }, method: "GET" },
    {
      action: "list-builtin-templates",
      method: "GET",
      expect: { "templates.0.builtIn": true },
    },
    {
      expectVisible:
        ".d2-folders-list, [data-testid=\"sidebar-folders-empty-state\"]",
    },
    { expectVisible: `${SUGGESTED} .d2-template-grid` },
    { expectHidden: '[role="alert"]:has-text("Could not load folders")' },
    { expectHidden: 'button:has-text("Retry folders")' },
    { expectHidden: `${SUGGESTED} [role="alert"]` },
  ],
} as const;
