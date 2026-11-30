import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

import JSZip from "jszip";

/** Builder's own cap on an import ZIP (`PROJECT_IMPORT_MAX_BYTES`). */
export const BUILDER_IMPORT_MAX_BYTES = 250 * 1024 * 1024;
const BUILDER_API_HOST = "https://api.builder.io";
const TOKEN_ENV = "BUILDER_PERSONAL_ACCESS_TOKEN";
const SPACE_ENV = "BUILDER_SPACE_ID";

// Left out when the folder isn't a git work tree, mirroring the app
// template's .gitignore: dependencies, build output, local data and state.
const FALLBACK_SKIPPED_DIRS = new Set([
  ".agent-native",
  ".deploy-tmp",
  ".generated",
  ".git",
  ".netlify",
  ".output",
  ".react-router",
  ".tmp",
  ".vercel",
  "build",
  "data",
  "dist",
  "node_modules",
]);

type Fetch = typeof fetch;

export interface BuilderImportOptions {
  dir: string;
  name: string;
  spaceId: string;
  /** Start from the agent-native starter and port the app into it; Builder only offers Publish then. */
  convert: boolean;
  dryRun: boolean;
}

export interface BuilderImportResult {
  projectId: string;
  url: string;
}

/** `.env` files never leave the machine, even when git tracks one. */
function isSentFile(rel: string): boolean {
  const parts = rel.split("/");
  const base = parts[parts.length - 1] ?? "";
  if (parts.includes("node_modules") || parts.includes(".git")) return false;
  return !(
    base === ".env" ||
    (base.startsWith(".env.") && base !== ".env.example")
  );
}

function flagValue(args: string[], flag: string): string | undefined {
  const i = args.findIndex((a) => a === flag || a.startsWith(`${flag}=`));
  if (i === -1) return undefined;
  const arg = args[i]!;
  const value = arg.includes("=") ? arg.slice(flag.length + 1) : args[i + 1];
  if (!value || value.startsWith("--"))
    throw new Error(`${flag} needs a value`);
  return value;
}

export function parseBuilderImportArgs(
  args: string[],
  env: NodeJS.ProcessEnv = process.env,
  cwd = process.cwd(),
): BuilderImportOptions {
  const known = new Set(["--name", "--space", "--as-is", "--dry-run"]);
  const positional: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]!;
    const flag = arg.split("=")[0]!;
    if (!arg.startsWith("--")) positional.push(arg);
    else if (!known.has(flag)) throw new Error(`Unknown option ${arg}`);
    else if ((flag === "--name" || flag === "--space") && !arg.includes("="))
      i++;
  }
  if (positional.length > 1) throw new Error("Give one app folder");
  const dir = path.resolve(cwd, positional[0] ?? ".");
  if (!fs.existsSync(path.join(dir, "package.json"))) {
    throw new Error(
      `${dir} has no package.json; run this from the app's folder`,
    );
  }
  const dryRun = args.includes("--dry-run");
  const spaceId = flagValue(args, "--space") ?? env[SPACE_ENV] ?? "";
  if (!spaceId && !dryRun) {
    throw new Error(
      `Pass --space <space id> or set ${SPACE_ENV}: the space's Public API Key, from Builder's Account settings`,
    );
  }
  return {
    dir,
    name: flagValue(args, "--name") ?? path.basename(dir),
    spaceId,
    convert: !args.includes("--as-is"),
    dryRun,
  };
}

/** The app's files, relative to `dir`, as the import ZIP holds them. */
export function listImportFiles(dir: string): string[] {
  let files: string[];
  try {
    files = execFileSync(
      "git",
      [
        "ls-files",
        "-z",
        "--cached",
        "--others",
        "--exclude-standard",
        "--",
        ".",
      ],
      { cwd: dir, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
    )
      .split("\0")
      .filter(Boolean)
      // Only regular files: not ones deleted but still in the index, and not
      // symlinks, which Builder's import skips.
      .filter((rel) => {
        try {
          return fs.lstatSync(path.join(dir, rel)).isFile();
        } catch {
          return false;
        }
      });
  } catch {
    files = [];
    const walk = (rel: string) => {
      for (const entry of fs.readdirSync(path.join(dir, rel), {
        withFileTypes: true,
      })) {
        const child = rel ? `${rel}/${entry.name}` : entry.name;
        if (entry.isDirectory()) {
          if (!FALLBACK_SKIPPED_DIRS.has(entry.name)) walk(child);
        } else if (entry.isFile()) {
          files.push(child);
        }
      }
    };
    walk("");
  }
  return files.filter(isSentFile).sort();
}

export async function zipImportFiles(
  dir: string,
  files: string[],
): Promise<Uint8Array> {
  const zip = new JSZip();
  for (const rel of files) zip.file(rel, fs.readFileSync(path.join(dir, rel)));
  return zip.generateAsync({
    type: "uint8array",
    compression: "DEFLATE",
    compressionOptions: { level: 6 },
  });
}

async function refusal(step: string, response: Response): Promise<Error> {
  const body = (await response.json().catch(() => ({}))) as {
    message?: unknown;
    error?: unknown;
  };
  const said =
    typeof body.message === "string"
      ? body.message
      : typeof body.error === "string"
        ? body.error
        : "";
  let hint = "";
  if (response.status === 401 || response.status === 403) {
    hint = said.includes("not enabled")
      ? " Builder hasn't turned on project import for this account yet."
      : ` Check that ${TOKEN_ENV} is a personal access token with write scope, allowed for this space.`;
  }
  return new Error(
    `${step} failed (${response.status})${said ? `: ${said}` : ""}.${hint}`,
  );
}

/**
 * Sends a ZIP to Builder the way its "Import project → Upload a ZIP" page
 * does: start an upload, stream the bytes through Builder's upload proxy, then
 * create the project from the upload.
 */
export async function importZipToBuilder(
  opts: Pick<BuilderImportOptions, "name" | "spaceId" | "convert">,
  token: string,
  zip: Uint8Array,
  fileName: string,
  fetchImpl: Fetch = fetch,
): Promise<BuilderImportResult> {
  const api = (route: string) =>
    `${BUILDER_API_HOST}${route}?apiKey=${encodeURIComponent(opts.spaceId)}`;
  const auth = { Authorization: `Bearer ${token}` };

  const start = await fetchImpl(api("/projects/imports/upload/start"), {
    method: "POST",
    headers: { ...auth, "Content-Type": "application/json" },
    body: JSON.stringify({ fileName, size: zip.byteLength }),
  });
  if (!start.ok) throw await refusal("Starting the upload", start);
  const { uploadUrl, uploadToken } = (await start.json()) as {
    uploadUrl: string;
    uploadToken: string;
  };

  // The proxy signs this range from the declared size, so it must match exactly.
  const session = await fetchImpl(uploadUrl, {
    method: "POST",
    headers: {
      "x-goog-resumable": "start",
      "x-goog-content-length-range": `0,${zip.byteLength}`,
      "Content-Type": "application/zip",
    },
  });
  const sessionUri = session.headers.get("Location");
  if (!session.ok || !sessionUri)
    throw await refusal("Opening the upload", session);
  const put = await fetchImpl(sessionUri, {
    method: "PUT",
    headers: {
      "Content-Range": `bytes 0-${zip.byteLength - 1}/${zip.byteLength}`,
    },
    body: zip as unknown as BodyInit,
  });
  if (put.status !== 200 && put.status !== 201)
    throw await refusal("Uploading the ZIP", put);

  const created = await fetchImpl(api("/projects/create"), {
    method: "POST",
    headers: { ...auth, "Content-Type": "application/json" },
    body: JSON.stringify({
      name: opts.name,
      source: {
        kind: "upload",
        uploadToken,
        origin: "upload",
        convertToAgentNative: opts.convert,
      },
    }),
  });
  if (!created.ok) throw await refusal("Creating the project", created);
  const result = (await created.json()) as {
    project?: { id?: string };
    branch?: { name?: string };
    browserUrl?: string;
  };
  const projectId = result.project?.id;
  if (!projectId)
    throw new Error("Builder created the project but returned no project id");
  return {
    projectId,
    url:
      result.browserUrl ??
      `https://builder.io/app/projects/${projectId}/${result.branch?.name ?? "main"}`,
  };
}

export async function runBuilderImport(
  args: string[],
  env: NodeJS.ProcessEnv = process.env,
  fetchImpl: Fetch = fetch,
): Promise<BuilderImportResult | undefined> {
  const opts = parseBuilderImportArgs(args, env);
  const files = listImportFiles(opts.dir);
  if (files.length === 0) throw new Error(`No files to send from ${opts.dir}`);
  const zip = await zipImportFiles(opts.dir, files);
  const mb = (zip.byteLength / 1024 / 1024).toFixed(1);
  if (zip.byteLength > BUILDER_IMPORT_MAX_BYTES) {
    throw new Error(`The ZIP is ${mb} MB; Builder takes up to 250 MB`);
  }
  if (opts.dryRun) {
    for (const rel of files) console.log(rel);
    console.log(
      `\n${files.length} files, ${mb} MB zipped. Nothing was sent (--dry-run).`,
    );
    return undefined;
  }
  const token = env[TOKEN_ENV];
  if (!token) {
    throw new Error(
      `Set ${TOKEN_ENV} to a Builder personal access token with write scope (Account settings → Access)`,
    );
  }

  console.log(`Sending ${files.length} files (${mb} MB) to Builder...`);
  const result = await importZipToBuilder(
    opts,
    token,
    zip,
    `${opts.name}.zip`,
    fetchImpl,
  );
  console.log(`\nBuilder project: ${result.url}`);
  console.log(
    opts.convert
      ? "Builder's agent now moves the app onto its agent-native starter, which takes a few minutes and uses Builder credits. Publish is in the project once it finishes, on plans that include hosting."
      : "Imported as-is: the app runs in Builder as it is, without Publish.",
  );
  return result;
}
