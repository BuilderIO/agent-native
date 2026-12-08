import { describe, expect, it } from "vitest";

import { findSourceFile, sourceFilesFromMaps } from "./source-files.js";

const map = {
  mapUrl: "http://app.test/app/routes/home.tsx",
  sources: [
    "/app/routes/home.tsx",
    "/node_modules/react/index.js",
    "/app/big.ts",
  ],
  sourcesContent: ["export default 1;", "react", "x".repeat(300_000)],
};

describe("source files from source maps", () => {
  it("keeps the app's own files and drops dependencies and oversized files", () => {
    const { files, truncated } = sourceFilesFromMaps([map]);
    expect(files).toEqual([
      { path: "app/routes/home.tsx", content: "export default 1;" },
    ]);
    expect(truncated).toBe(true);
  });

  it("finds a file by a code location that is a suffix or extension of its path", () => {
    const files = [
      { path: "workspace/app/routes/home.tsx", content: "a" },
      { path: "app/routes/other.tsx", content: "b" },
    ];
    expect(findSourceFile(files, "app/routes/home.tsx")?.content).toBe("a");
    expect(findSourceFile(files, "app/routes/missing.tsx")).toBeNull();
  });
});
