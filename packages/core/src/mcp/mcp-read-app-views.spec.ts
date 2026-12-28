import { fileURLToPath } from "node:url";

import { beforeAll, describe, expect, it } from "vitest";

import {
  BASELINE_PATH as PARITY_BASELINE_PATH,
  readParityGaps,
} from "../../../../scripts/guard-no-new-mcp-parity-gaps.js";
import {
  BASELINE_PATH,
  readReadAppViews,
} from "../../../../scripts/guard-no-new-read-app-views.js";
import {
  LOAD_TIMEOUT_MS,
  baselineSection,
  catalogBaselineForApps,
  catalogTemplateScope,
  loadAppCatalogs,
  templateIdsWithAgentChat,
  readActionsOpeningWholeApp,
  undecidedMcpActions,
  type AppCatalog,
} from "./advertised-catalog.harness.js";

const root = fileURLToPath(new URL("../../../../", import.meta.url));
const VIEWS = readReadAppViews(root);
const GAPS = readParityGaps(root);
let apps: AppCatalog[];

beforeAll(async () => {
  apps = await loadAppCatalogs();
}, LOAD_TIMEOUT_MS);

// oracle-change(packages/core/src/mcp/agent-mcp-parity.spec.ts): both contracts share one catalog load and the same inventory check.
it("finds every eligible app's catalog", () => {
  expect(apps.map((app) => app.appId)).toEqual(templateIdsWithAgentChat());
});

it("finds the full app catalog inventory", ({ skip }) => {
  skip(
    catalogTemplateScope.isScoped,
    "The full catalog count requires an unscoped run",
  );
  expect(apps.length).toBeGreaterThan(10);
});

function openingIds(): Set<string> {
  const ids = new Set<string>();
  for (const app of apps) {
    for (const name of readActionsOpeningWholeApp(app)) {
      ids.add(`${app.appId}/${name}`);
    }
  }
  return ids;
}

describe("read-only actions show a piece of the app or nothing", () => {
  it("keeps new read-only actions from opening the whole app", () => {
    const missing = [...openingIds()]
      .filter((id) => {
        const [section, name] = id.split("/") as [string, string];
        return !VIEWS[section]?.includes(name);
      })
      .sort();
    expect(
      missing.map(
        (id) =>
          `${id} is read-only but opens the whole app in the chat: its embedApp() view asks for the side panel. ` +
          "A read, list or search answers in text with its link. To show the user one thing, such as a clip or a chart, " +
          'use `embedApp({ display: "inline" })` on a route that renders only that piece. When the user asks to open the app, ' +
          "the built-in open_app tool does it. " +
          `Do not add it to ${BASELINE_PATH}: that baseline may only shrink (guard:no-new-read-app-views rejects added ids).`,
      ),
    ).toEqual([]);
  });

  it("keeps the baseline limited to read-only actions that still open the whole app", () => {
    const opening = openingIds();
    const baseline = catalogBaselineForApps(
      VIEWS,
      apps.map((app) => app.appId),
    );
    const stale = Object.entries(baseline).flatMap(([section, names]) =>
      names
        .filter((name) => !opening.has(`${section}/${name}`))
        .map((name) => `${section}/${name}`),
    );
    expect(
      stale.map(
        (id) =>
          `${id} in ${BASELINE_PATH} names an action that was removed, is no longer read-only, or no longer opens the whole app. Delete it.`,
      ),
    ).toEqual([]);
  });
});

function undecidedIds(): Set<string> {
  const ids = new Set<string>();
  for (const app of apps) {
    for (const name of undecidedMcpActions(app)) {
      ids.add(`${baselineSection(app, name)}/${name}`);
    }
  }
  return ids;
}

// An outside agent connected to an app can call only what the app serves over
// MCP, so every action the app's own agent can call needs a decision: served,
// or kept in-app with a reason. This holds new actions to that and lets the
// baseline of actions that predate the check only shrink.
describe("MCP parity with each app's own agent", () => {
  it("has a section for every app, plus core, and nothing else", () => {
    const sections = [...apps.map((app) => app.appId), "core"];
    expect(Object.keys(catalogBaselineForApps(GAPS, sections)).sort()).toEqual(
      sections.sort(),
    );
  });

  it("requires an MCP decision for every action an app's own agent can call", () => {
    const missing = [...undecidedIds()]
      .filter((id) => {
        const [section, name] = id.split("/") as [string, string];
        return !GAPS[section]?.includes(name);
      })
      .sort();
    expect(
      missing.map(
        (id) =>
          `${id} has no MCP decision. Set mcpTool to true (listed), "search" (discoverable), or false (in-app only, with a reason). ${PARITY_BASELINE_PATH} may only shrink.`,
      ),
    ).toEqual([]);
  });

  it("keeps the baseline limited to actions that are still undecided", () => {
    const undecided = undecidedIds();
    const appSections = apps.map((app) => app.appId);
    const baseline = catalogBaselineForApps(GAPS, appSections);
    const stale = Object.entries(baseline).flatMap(([section, names]) =>
      names
        .filter((name) => !undecided.has(`${section}/${name}`))
        .map((name) => `${section}/${name}`),
    );
    expect(
      stale.map(
        (id) =>
          `Remove ${id} from ${PARITY_BASELINE_PATH}. The action was removed, is served, declares mcpTool, or is ruled out by the framework.`,
      ),
    ).toEqual([]);
  });

  it("lists each action once, sorted", () => {
    const sections = [...apps.map((app) => app.appId), "core"];
    for (const [section, names] of Object.entries(
      catalogBaselineForApps(GAPS, sections),
    )) {
      expect({ [section]: names }).toEqual({
        [section]: [...new Set(names)].sort(),
      });
    }
  });
});
