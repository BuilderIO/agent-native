import { fileURLToPath } from "node:url";

import { build } from "esbuild";
import { describe, expect, it } from "vitest";

describe("LaunchDarkly client server bundling", () => {
  it("pulls the SDK into a server bundle so deployed functions ship it", async () => {
    const result = await build({
      entryPoints: [fileURLToPath(new URL("./client.ts", import.meta.url))],
      bundle: true,
      platform: "node",
      format: "esm",
      write: false,
      metafile: true,
      logLevel: "silent",
    });

    expect(
      Object.keys(result.metafile.inputs).some((input) =>
        input.includes("node_modules/@launchdarkly/node-server-sdk/"),
      ),
    ).toBe(true);
  });
});
