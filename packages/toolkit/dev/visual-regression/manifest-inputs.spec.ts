import { fileURLToPath } from "node:url";

import { PARTS } from "@agent-native/design-system/catalog";
import { expect, it } from "vitest";

import { withImportTags } from "../../.storybook/manifest-imports.js";

it("publishes the Switch input names, fallback values and descriptions from its catalog entry", () => {
  const project = fileURLToPath(new URL("../../", import.meta.url));
  const part = PARTS.find((entry) => entry.name === "switch");
  const result = withImportTags(
    {
      components: {
        v: 0,
        components: {
          "components-switch": {
            id: "components-switch",
            path: "dev/stories/components/switch.stories.tsx",
            name: "Switch",
            jsDocTags: {},
            stories: [],
          },
        },
      },
    },
    [],
    "@agent-native/toolkit",
    project,
  );
  expect(part?.cssInputs?.["--switch-width"]).toMatchObject({
    fallback: expect.stringMatching(/\S/),
    description: expect.stringMatching(/\S/),
  });
  expect(result.components?.components["components-switch"]).toMatchObject({
    cssInputs: part?.cssInputs,
  });
});

it("keeps recipes discoverable without advertising local fixtures as installable components", () => {
  const project = fileURLToPath(new URL("../../", import.meta.url));
  const workspace = "import { EditorWorkspace } from './editor-workspace.js';";
  const result = withImportTags(
    {
      components: {
        v: 0,
        components: {
          workspace: {
            id: "patterns-editor-workspace",
            path: "dev/stories/patterns/editor-workspace.stories.tsx",
            name: "EditorWorkspace",
            import: workspace,
            jsDocTags: {},
            stories: [
              { id: "patterns-editor-workspace--dockable", name: "Dockable" },
            ],
          },
          inspector: {
            id: "patterns-design-property-inspector",
            path: "dev/stories/patterns/design-property-inspector.stories.tsx",
            name: "DesignSelectionProperties",
            import:
              workspace +
              "\nimport { DesignSelectionProperties } from '@agent-native/toolkit';",
            jsDocTags: {},
            stories: [],
          },
        },
      },
    },
    [],
    "@agent-native/toolkit",
    project,
  ).components?.components;
  expect(result?.workspace).toMatchObject({
    kind: "recipe",
    stories: [{ id: "patterns-editor-workspace--dockable", name: "Dockable" }],
  });
  expect(result?.workspace.import).toBeUndefined();
  expect(result?.inspector).toMatchObject({
    kind: "component",
    installation: {
      name: "@agent-native/design-system-react",
      stylesheet: "@agent-native/design-system/editor.css",
      status: "preview",
    },
  });
  expect(result?.inspector.import).toMatch(
    /^import\s*\{\s*DesignSelectionProperties,?\s*\} from ['"]@agent-native\/design-system-react\/design-property-inspector['"];$/,
  );
});
