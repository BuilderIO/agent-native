import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";

import JSZip from "jszip";

import type { BuilderSignIn } from "./builder-sign-in.js";

/** Builder's own cap on an import ZIP (`PROJECT_IMPORT_MAX_BYTES`). */
export const BUILDER_IMPORT_MAX_BYTES = 250 * 1024 * 1024;
const BUILDER_API_HOST = "https://api.builder.io";
const TOKEN_ENV = "BUILDER_PERSONAL_ACCESS_TOKEN";
const SPACE_ENV = "BUILDER_SPACE_ID";

const REFUSAL_HINTS: [said: string, hint: string][] = [
  [
    "not enabled",
    "Builder hasn't turned on project import for this account yet.",
  ],
  [
    "Invalid or inactive",
    "Builder doesn't know this token, or it was revoked or has expired: make a new one under Account settings → Access.",
  ],
  ["lacks required scope", "The token needs write scope."],
  [
    "not authorized for this space",
    "Allow this space on the token, or check the --space value.",
  ],
  [
    "does not match spaceId",
    "The space picked on Builder's sign-in page isn't the --space one: run it again and pick that space, or leave out --space.",
  ],
];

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

export interface BuilderAuth {
  token: string;
  via: "sign-in" | "token";
}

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

function isSentFile(rel: string): boolean {
  const parts = rel.split("/");
  const base = parts[parts.length - 1] ?? "";
  if (parts.includes("node_modules") || parts.includes(".git")) return false;
  return !(
    base === ".env" ||
    (base.startsWith(".env.") && base !== ".env.example")
  );
}

export function parseBuilderImportArgs(
  args: string[],
  env: NodeJS.ProcessEnv = process.env,
  cwd = process.cwd(),
): BuilderImportOptions {
  const { values, positionals } = parseArgs({
    args,
    options: {
      name: { type: "string" },
      space: { type: "string" },
      "as-is": { type: "boolean" },
      "dry-run": { type: "boolean" },
    },
    allowPositionals: true,
  });
  if (positionals.length > 1) throw new Error("Give one app folder");
  const dir = path.resolve(cwd, positionals[0] ?? ".");
  if (!fs.existsSync(path.join(dir, "package.json"))) {
    throw new Error(
      `${dir} has no package.json; run this from the app's folder`,
    );
  }
  const dryRun = values["dry-run"] === true;
  const spaceId = values.space ?? env[SPACE_ENV];
  if (!spaceId && env[TOKEN_ENV] && !dryRun) {
    throw new Error(
      `With ${TOKEN_ENV} set, pass --space <space id> or set ${SPACE_ENV}: the space's Public API Key, from Builder's Account settings. Or unset ${TOKEN_ENV} to sign in to Builder and pick the space there.`,
    );
  }
  return {
    dir,
    name: values.name ?? path.basename(dir),
    spaceId: spaceId ?? "",
    convert: values["as-is"] !== true,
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
      .filter(
        (rel) =>
          fs
            .lstatSync(path.join(dir, rel), { throwIfNoEntry: false })
            ?.isFile() === true,
      );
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

async function refusal(
  step: string,
  response: Response,
  via: BuilderAuth["via"],
): Promise<Error> {
  const text = (await response.text()).trim();
  const said =
    text && response.headers.get("content-type")?.includes("json")
      ? errorText(JSON.parse(text))
      : text.slice(0, 300);
  let hint = "";
  if (response.status === 401 || response.status === 403) {
    const known = REFUSAL_HINTS.find(([text]) => said.includes(text));
    const fallback =
      via === "sign-in"
        ? `Run the command again to sign in afresh, or send it with a personal access token: set ${TOKEN_ENV} and pass --space.`
        : `Check that ${TOKEN_ENV} is a personal access token with write scope, allowed for this space.`;
    hint = ` ${known?.[1] ?? fallback}`;
  }
  return new Error(
    `${step} failed (${response.status})${said ? `: ${said}` : ""}.${hint}`,
  );
}

function errorText(body: unknown): string {
  if (typeof body !== "object" || body === null) return "";
  if ("message" in body && typeof body.message === "string")
    return body.message;
  if ("error" in body && typeof body.error === "string") return body.error;
  return "";
}

/**
 * Sends a ZIP to Builder the way its "Import project → Upload a ZIP" page
 * does: start an upload, stream the bytes through Builder's upload proxy, then
 * create the project from the upload.
 */
export async function importZipToBuilder(
  opts: Pick<BuilderImportOptions, "name" | "spaceId" | "convert">,
  credential: BuilderAuth,
  zip: Uint8Array,
  fileName: string,
  fetchImpl: Fetch = fetch,
): Promise<BuilderImportResult> {
  const api = (route: string) =>
    opts.spaceId
      ? `${BUILDER_API_HOST}${route}?apiKey=${encodeURIComponent(opts.spaceId)}`
      : `${BUILDER_API_HOST}${route}`;
  const auth = { Authorization: `Bearer ${credential.token}` };
  const refused = (step: string, response: Response) =>
    refusal(step, response, credential.via);

  const start = await fetchImpl(api("/projects/imports/upload/start"), {
    method: "POST",
    headers: { ...auth, "Content-Type": "application/json" },
    body: JSON.stringify({ fileName, size: zip.byteLength }),
  });
  if (!start.ok) throw await refused("Starting the upload", start);
  const { uploadUrl, uploadToken } = (await start.json()) as {
    uploadUrl: string;
    uploadToken: string;
  };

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
    throw await refused("Opening the upload", session);
  const put = await fetchImpl(sessionUri, {
    method: "PUT",
    headers: {
      "Content-Range": `bytes 0-${zip.byteLength - 1}/${zip.byteLength}`,
    },
    body: zip as unknown as BodyInit,
  });
  if (put.status !== 200 && put.status !== 201)
    throw await refused("Uploading the ZIP", put);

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
  if (!created.ok) throw await refused("Creating the project", created);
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

async function signInWithBrowser(): Promise<BuilderSignIn> {
  const { signInToBuilder } = await import("./builder-sign-in.js");
  return signInToBuilder();
}

export async function runBuilderImport(
  args: string[],
  env: NodeJS.ProcessEnv = process.env,
  fetchImpl: Fetch = fetch,
  signIn: () => Promise<BuilderSignIn> = signInWithBrowser,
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
  let session: BuilderSignIn | undefined;
  let credential: BuilderAuth;
  if (token) {
    credential = { token, via: "token" };
  } else {
    session = await signIn();
    credential = { token: session.token, via: "sign-in" };
  }

  let result: BuilderImportResult;
  try {
    console.log(`Sending ${files.length} files (${mb} MB) to Builder...`);
    result = await importZipToBuilder(
      opts,
      credential,
      zip,
      `${opts.name}.zip`,
      fetchImpl,
    );
  } finally {
    if (session) {
      try {
        await session.revoke();
      } catch (error) {
        console.warn(
          `Couldn't revoke the Builder sign-in (${error instanceof Error ? error.message : String(error)}); it expires on its own.`,
        );
      }
    }
  }
  console.log(`\nBuilder project: ${result.url}`);
  console.log(
    opts.convert
      ? "Builder's agent now moves the app onto its agent-native starter, which takes a few minutes and uses Builder credits. Publish is in the project once it finishes, on plans that include hosting."
      : "Imported as-is: the app runs in Builder as it is, without Publish.",
  );
  return result;
}
