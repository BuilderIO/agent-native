import { createHash } from "node:crypto";
import { realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { mergeConfig } from "vite";

import { calendarAppConfig } from "../../vite.config.ts";

// Isolated dev server for the time-zone search oracle. This checkout's
// node_modules and workspace packages are symlinks into the shared integrate
// checkout, so Vite needs read access there while keeping its own cache under
// a temporary, per-checkout directory instead of the shared one.
const appRoot = fileURLToPath(new URL("../..", import.meta.url));
const worktreeRoot = fileURLToPath(new URL("../../../../", import.meta.url));
const rootNodeModules = realpathSync(
  fileURLToPath(new URL("../../../../node_modules", import.meta.url)),
);
const appNodeModules = realpathSync(`${appRoot}/node_modules`);
const sharedCheckoutRoot = dirname(rootNodeModules);

export default mergeConfig(calendarAppConfig("serve"), {
  cacheDir: join(
    tmpdir(),
    "calendar-time-zone-search-vite",
    createHash("sha256").update(worktreeRoot).digest("hex").slice(0, 16),
  ),
  server: {
    fs: {
      allow: [
        appRoot,
        worktreeRoot,
        rootNodeModules,
        appNodeModules,
        sharedCheckoutRoot,
      ],
    },
  },
});
