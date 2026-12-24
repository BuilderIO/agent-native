// Asks the stand-in for Codex everything that VS Code asks before the answer to a first message is there. An older copy answered one
// of these questions with nothing. VS Code then stopped before it sent the message, and no app was needed to find that out.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { createInterface } from "node:readline";

/** The one stand-in, the same file as in the chat check that passed. */
export const standInFile = join(import.meta.dirname, "../tmp-chat-standin/standin.cjs");
export const standInSha = "43c5a867e2798765a00194ca1530e5b4e7a346bfbc53beafd60345341e979591";
export const isTheOne = (file = standInFile) => createHash("sha256").update(fs.readFileSync(file)).digest("hex") === standInSha;

/** Each question with what its answer must have. `chat` is the id of the chat that the stand-in has just started. */
const questions = [
  ["initialize", {}, (r) => r.codexHome && r.userAgent],
  ["account/read", {}, (r) => r.account?.type],
  ["getAuthStatus", {}, (r) => r.authMethod],
  ["account/rateLimits/read", {}, (r) => r.rateLimits],
  ["config/read", { includeLayers: true }, (r) => r.config?.model && Array.isArray(r.layers)],
  ["model/list", {}, (r) => r.data.length === 2 && r.data.every((one) => one.model && one.displayName)],
  ["thread/list", {}, (r) => Array.isArray(r.data)],
  ["skills/list", { cwds: ["/made-up"] }, (r) => r.data[0].cwd === "/made-up" && Array.isArray(r.data[0].skills)],
  ["hooks/list", { cwds: ["/made-up"] }, (r) => ["hooks", "warnings", "errors"].every((name) => Array.isArray(r.data[0][name]))],
  ["mcpServerStatus/list", {}, (r) => Array.isArray(r.data)],
  ["thread/start", { cwd: "/made-up", model: "gpt-reef", modelProvider: "openai" }, (r) => r.thread?.id && r.model],
  ["thread/resume", (chat) => ({ threadId: chat }), (r) => r.thread?.id],
  ["thread/read", (chat) => ({ threadId: chat, includeTurns: true }), (r) => Array.isArray(r.thread.turns)],
  ["turn/start", (chat, words) => ({ threadId: chat, model: "gpt-reef", input: [{ type: "text", text: words }] }), (r) => r.turn?.id],
  ["thread/unsubscribe", (chat) => ({ threadId: chat }), (r) => r.status],
];
/** What VS Code asks only after a person did something else than send a message. The stand-in has no answer to these. */
const later = [
  ...["account/login/start", "account/logout", "config/batchWrite", "config/mcpServer/reload", "mcpServer/resource/read"],
  ...["mcpServer/tool/call", "thread/approveGuardianDeniedAction", "thread/archive", "thread/compact/start", "thread/fork"],
  ...["thread/revert", "thread/settings/update", "thread/turns/list", "thread/unarchive", "turn/interrupt", "turn/settings/update"],
  "turn/steer",
];

/** The questions in VS Code's own code that are on neither list. There must be none. */
export function unknownQuestions(src) {
  const folder = join(src, "src/vs/platform/agentHost/node/codex");
  const code = fs.readdirSync(folder).filter((name) => name.endsWith(".ts")).map((name) => fs.readFileSync(join(folder, name), "utf8")).join("\n");
  const asked = new Set([...code.matchAll(/\.request<'([a-zA-Z/]+)'/g)].map((match) => match[1]));
  assert(asked.size > 25); // Otherwise the code looks different now and this has read nothing.
  const known = new Set([...questions.map(([name]) => name), ...later]);
  return [...asked].filter((name) => !known.has(name));
}

/** The questions without a proper answer, and "answer" when the words of the answer don't come. */
export async function unansweredQuestions(file, words, expected) {
  const root = fs.realpathSync(fs.mkdtempSync(join(tmpdir(), "ask-")));
  const bin = join(root, "sdk/node_modules/@openai/codex-darwin-arm64/vendor/aarch64-apple-darwin/bin/codex");
  fs.mkdirSync(dirname(bin), { recursive: true });
  fs.mkdirSync(join(root, "audit"));
  fs.writeFileSync(join(root, "audit/fixture"), "");
  fs.copyFileSync(file, bin);
  const child = spawn(process.execPath, [bin, "app-server"], { env: { CODEX_HOME: root }, stdio: ["pipe", "pipe", "ignore"] });
  const waiting = new Map();
  let said = "";
  createInterface({ input: child.stdout }).on("line", (line) => {
    const message = JSON.parse(line);
    if (message.method === "item/completed") said = message.params.item.text;
    waiting.get(message.method ?? message.id)?.(message);
  });
  const next = (key) =>
    new Promise((resolve) => {
      const limit = setTimeout(resolve, 5000);
      waiting.set(key, (message) => (clearTimeout(limit), resolve(message)));
    });
  const bad = [];
  try {
    const done = next("turn/completed");
    let chat;
    for (const [id, [method, params, right]] of questions.entries()) {
      const reply = next(id);
      child.stdin.write(JSON.stringify({ id, method, params: typeof params === "function" ? params(chat, words) : params }) + "\n");
      const result = (await reply)?.result;
      try {
        assert(right(result));
      } catch {
        bad.push(method);
      }
      if (method === "thread/start") chat = result?.thread?.id;
    }
    await done;
    if (said !== expected) bad.push("answer");
    const unhandled = fs.readFileSync(join(root, "audit/events"), "utf8").includes('"unhandled"');
    if (unhandled) bad.push("unhandled");
  } finally {
    const over = new Promise((resolve) => child.once("exit", resolve));
    if (child.exitCode === null && child.kill()) await over;
    fs.rmSync(root, { recursive: true, force: true });
  }
  return bad;
}
