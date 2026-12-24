import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { basename, join } from "node:path";

// The version under test is not on npm yet. Serve this branch's two packages on
// loopback so the README's npx command runs exactly as written.
const dir = process.argv[2]!;
const packages: {
  file: string;
  manifest: { name: string; version: string };
}[] = JSON.parse(readFileSync(join(dir, "packages.json"), "utf8"));
const server = createServer((request, response) => {
  const path = decodeURIComponent(request.url ?? "").slice(1);
  const file = packages.find((p) => path === "files/" + p.file);
  if (file) return response.end(readFileSync(join(dir, basename(file.file))));
  const item = packages.find((p) => p.manifest.name === path);
  if (!item) {
    response.statusCode = 404;
    return response.end("{}");
  }
  const { name, version } = item.manifest;
  const hash = createHash("sha512").update(readFileSync(join(dir, item.file)));
  const { port } = server.address() as { port: number };
  response.setHeader("content-type", "application/json");
  response.end(
    JSON.stringify({
      name,
      "dist-tags": { latest: version },
      versions: {
        [version]: {
          ...item.manifest,
          dist: {
            tarball: `http://127.0.0.1:${port}/files/${item.file}`,
            integrity: "sha512-" + hash.digest("base64"),
          },
        },
      },
    }),
  );
});
server.listen(0, "127.0.0.1", () =>
  writeFileSync(
    join(dir, "url"),
    `http://127.0.0.1:${(server.address() as { port: number }).port}/`,
  ),
);
