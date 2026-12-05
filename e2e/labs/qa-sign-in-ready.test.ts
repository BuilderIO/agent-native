import assert from "node:assert/strict";
import test from "node:test";

import { hydratedControlProbe, waitUntilHydrated } from "./qa-sign-in-ready.ts";

function withDocument(controls: Record<string, object>, run: () => void) {
  const original = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { querySelector: (selector: string) => controls[selector] ?? null },
  });
  try {
    run();
  } finally {
    if (original) Object.defineProperty(globalThis, "document", original);
    else Reflect.deleteProperty(globalThis, "document");
  }
}

await test("a control counts as interactive only once React has attached to it", () => {
  withDocument(
    {
      "#server-rendered": { id: "plain" },
      "#hydrated": { __reactProps$abc123: { onClick() {} } },
    },
    () => {
      assert.equal(hydratedControlProbe("#missing"), false);
      assert.equal(hydratedControlProbe("#server-rendered"), false);
      assert.equal(hydratedControlProbe("#hydrated"), true);
    },
  );
});

await test("waiting for hydration surfaces the timeout instead of continuing", async () => {
  const page = {
    waitForFunction: async (_fn: unknown, _arg: unknown, options: unknown) => {
      assert.deepEqual(options, { timeout: 5 });
      throw new Error("Timeout 5ms exceeded");
    },
  };
  await assert.rejects(
    waitUntilHydrated(page as never, "#use-password-link", 5),
    /Timeout 5ms/,
  );
});
