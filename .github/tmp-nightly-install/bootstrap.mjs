// Use the runner's Node and npm to get the same Node as the build. No release manifest lookup.
import { guarded } from "./guarded.mjs";
import { rawHostBlocked } from "./raw-host.mjs";
try {
  await rawHostBlocked();
  const result = await guarded(
    "npm",
    [
      "install",
      "--prefix",
      "tools",
      "--ignore-scripts",
      "node-bin-darwin-arm64@24.22.3",
    ],
    { cwd: process.env.RUNNER_TEMP },
  );
  if (result.refused || result.status !== 0) {
    console.log(
      JSON.stringify({
        code: result.refused ? "DOWNLOAD_REFUSED" : "NODE_FAILED",
        cleanup: result.cleanup,
      }),
    );
    process.exitCode = 1;
  }
} catch {
  console.log('{"code":"NODE_FAILED"}');
  process.exitCode = 1;
}
