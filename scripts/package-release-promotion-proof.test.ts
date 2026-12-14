import assert from "node:assert/strict";
import { it } from "node:test";

import { promoteDistTags } from "./changeset-publish-sequential.ts";

it("leaves all fetchable packages staged when any package failed", async () => {
  const packages = [
    {
      dir: "",
      name: "@agent-native/toolkit",
      version: "1.0.0",
      packageJson: { peerDependencies: { "@agent-native/core": "^1.0.0" } },
    },
    {
      dir: "",
      name: "@agent-native/skills",
      version: "1.0.0",
      packageJson: {},
    },
  ];
  const moved: string[] = [];
  const errors: string[] = [];
  const originalError = console.error;
  console.error = (...args) => errors.push(args.join(" "));

  try {
    const result = await promoteDistTags(
      packages,
      new Set(["@agent-native/core"]),
      async (pkg) => moved.push(pkg.name),
    );

    assert.deepEqual(moved, []);
    assert.deepEqual(result, { moved: [], failures: [] });
    assert.deepEqual(errors, [
      "Not moving any latest dist-tag because @agent-native/core failed to publish or become fetchable; leaving @agent-native/toolkit, @agent-native/skills staged for a retry",
    ]);
  } finally {
    console.error = originalError;
  }
});
