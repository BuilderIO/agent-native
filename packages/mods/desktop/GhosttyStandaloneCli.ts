// @effect-diagnostics nodeBuiltinImport:off -- Standalone local CLI detection and streaming fallback for Ghostty HUD.
// @effect-diagnostics globalTimers:off -- Bounded subprocess timeout for local claude/codex CLI calls.
import * as NodeChildProcess from "node:child_process";
import * as NodeFSP from "node:fs/promises";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";

export interface GhosttyHudProviderInfo {
  readonly provider: "claude" | "chatgpt";
  readonly displayName: string;
  readonly connected: boolean;
  readonly model: string | null;
}
import {
  sanitizeGhosttyInsertCommand,
  type GhosttyAgentModId,
} from "./GhosttyAgent.ts";

export interface LocalCliStreamEvent {
  readonly type: "delta" | "done" | "error";
  readonly command?: string;
  readonly explanation?: string;
  readonly needsEditor?: boolean;
  readonly message?: string;
}

export interface LocalCliSuggestionInput {
  readonly mode: GhosttyAgentModId;
  readonly provider: "claude" | "chatgpt";
  readonly request: string;
  readonly selectedError: string | null;
  readonly cwd: string;
}

export interface LocalCliDetectionResult {
  readonly providers: readonly GhosttyHudProviderInfo[];
  readonly defaultProvider: "claude" | "chatgpt" | null;
  readonly binaries: {
    readonly claude: string | null;
    readonly codex: string | null;
  };
}

export interface LocalCliDeps {
  readonly env?: NodeJS.ProcessEnv;
  readonly homeDir?: string;
  readonly platform?: NodeJS.Platform;
  readonly resolveBinary?: (name: "claude" | "codex") => Promise<string | null>;
  readonly checkClaudeKeychain?: () => Promise<boolean>;
  readonly spawnProcess?: (
    command: string,
    args: readonly string[],
    options: { readonly cwd: string; readonly env: NodeJS.ProcessEnv },
  ) => NodeChildProcess.ChildProcess;
}

const LOCAL_CLI_TIMEOUT_MS = 60_000;
const MAX_PROMPT_CHARS = 8_000;

const STANDALONE_SYSTEM_PROMPT = [
  "You are an expert macOS terminal assistant inside Ghostty.",
  "Return ONLY the following three labeled lines with no markdown code fences, no backticks, and no extra commentary:",
  "COMMAND: <exact single-line macOS shell command to paste into the user's prompt>",
  "EXPLANATION: <one concise sentence explaining the flags or why this fixes the error>",
  "NEEDS_EDITOR: <true or false, true only if fixing this error requires editing project source files>",
  "Never suggest destructive commands without safe flags. Keep COMMAND to a single executable line with no trailing newline.",
].join("\n");

const CODEX_NO_PLUGIN_ARGS = [
  "--config",
  "features.connectors=false",
  "--config",
  "features.plugins=false",
  "--config",
  "features.apps=false",
  "--config",
  "features.codex_hooks=false",
  "--config",
  "features.hooks=false",
] as const;

function buildStandaloneUserPrompt(input: LocalCliSuggestionInput): string {
  const lines: string[] = [];
  if (input.mode === "natural-language-terminal") {
    lines.push(
      "Task: Suggest the safest macOS shell command for this request.",
    );
    if (input.cwd.trim()) lines.push(`Working directory: ${input.cwd.trim()}`);
    lines.push(`Request: ${input.request.trim()}`);
  } else {
    lines.push(
      "Task: Suggest the best macOS shell command to fix or diagnose this terminal error.",
    );
    if (input.cwd.trim()) lines.push(`Working directory: ${input.cwd.trim()}`);
    if (input.request.trim()) lines.push(`User note: ${input.request.trim()}`);
    if (input.selectedError?.trim()) {
      lines.push("Selected terminal error:");
      lines.push(input.selectedError.trim());
    }
  }
  return lines.join("\n").slice(0, MAX_PROMPT_CHARS);
}

function stripOuterCodeTicks(value: string): string {
  const trimmed = value.trim();
  if (trimmed.startsWith("```") && trimmed.endsWith("```")) {
    return trimmed
      .replace(/^```[a-zA-Z0-9_-]*\s*/, "")
      .replace(/```$/, "")
      .trim();
  }
  if (trimmed.startsWith("`") && trimmed.endsWith("`") && trimmed.length >= 2) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

export function parseLocalCliOutput(rawText: string): {
  readonly command: string;
  readonly explanation: string;
  readonly needsEditor: boolean;
} {
  const normalized = rawText.replace(/\r\n?/g, "\n").trim();
  if (!normalized) return { command: "", explanation: "", needsEditor: false };

  let command = "";
  let explanation = "";
  let needsEditor = false;
  let activeField: "command" | "explanation" | "needsEditor" | null = null;

  for (const rawLine of normalized.split("\n")) {
    const line = rawLine.trim();
    if (!line || line.startsWith("```")) continue;

    const commandMatch = /^COMMAND\s*:\s*(.*)$/i.exec(line);
    if (commandMatch) {
      activeField = "command";
      command = stripOuterCodeTicks(commandMatch[1] ?? "");
      continue;
    }
    const explanationMatch = /^EXPLANATION\s*:\s*(.*)$/i.exec(line);
    if (explanationMatch) {
      activeField = "explanation";
      explanation = (explanationMatch[1] ?? "").trim();
      continue;
    }
    const editorMatch = /^NEEDS_EDITOR\s*:\s*(.*)$/i.exec(line);
    if (editorMatch) {
      activeField = "needsEditor";
      needsEditor = /^true$/i.test((editorMatch[1] ?? "").trim());
      continue;
    }

    if (activeField === "command" && !command) {
      command = stripOuterCodeTicks(line);
    } else if (activeField === "explanation") {
      explanation = explanation ? `${explanation} ${line}` : line;
    }
  }

  if (!command && !explanation) {
    const nonEmpty = normalized
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.length > 0 && !line.startsWith("```"));
    command = stripOuterCodeTicks(nonEmpty[0] ?? "");
    explanation = nonEmpty.slice(1).join(" ").trim();
  }

  return {
    command: sanitizeGhosttyInsertCommand(command),
    explanation: explanation.replace(/\s+/g, " ").trim(),
    needsEditor,
  };
}

async function isExecutableFile(filePath: string): Promise<boolean> {
  try {
    await NodeFSP.access(filePath, NodeFSP.constants.X_OK);
    const stat = await NodeFSP.stat(filePath);
    return stat.isFile();
    // coercion-ok: An unavailable CLI or unreadable configuration cannot establish provider availability.
  } catch {
    return false;
  }
}

async function defaultResolveBinary(
  name: "claude" | "codex",
  env: NodeJS.ProcessEnv,
  homeDir: string,
): Promise<string | null> {
  const override = name === "claude" ? env.CLAUDE_BIN : env.CODEX_BIN;
  if (override?.trim() && (await isExecutableFile(override.trim()))) {
    return override.trim();
  }

  const pathDirs = (env.PATH ?? "").split(NodePath.delimiter).filter(Boolean);
  const fallbackDirs = [
    "/opt/homebrew/bin",
    "/usr/local/bin",
    NodePath.join(homeDir, ".local", "bin"),
    NodePath.join(homeDir, ".npm-global", "bin"),
  ];
  const seen = new Set<string>();
  for (const dir of [...pathDirs, ...fallbackDirs]) {
    if (seen.has(dir)) continue;
    seen.add(dir);
    const candidate = NodePath.join(dir, name);
    if (await isExecutableFile(candidate)) {
      return candidate;
    }
  }
  return null;
}

async function hasJsonKey(
  filePath: string,
  predicate: (parsed: Record<string, unknown>) => boolean,
): Promise<boolean> {
  try {
    const raw = await NodeFSP.readFile(filePath, "utf8");
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
      return false;
    return predicate(parsed as Record<string, unknown>);
    // coercion-ok: An unavailable CLI or unreadable configuration cannot establish provider availability.
  } catch {
    return false;
  }
}

async function defaultCheckClaudeKeychain(
  platform: NodeJS.Platform,
): Promise<boolean> {
  if (platform !== "darwin") return false;
  return new Promise<boolean>((resolve) => {
    // Check item presence via exit status only; never pass -w or read secret values.
    const child = NodeChildProcess.spawn(
      "/usr/bin/security",
      ["find-generic-password", "-s", "Claude Code-credentials"],
      { stdio: "ignore" },
    );
    const timer = setTimeout(() => {
      child.kill();
      resolve(false);
    }, 1_500);
    child.once("error", () => {
      clearTimeout(timer);
      resolve(false);
    });
    child.once("exit", (code) => {
      clearTimeout(timer);
      resolve(code === 0);
    });
  });
}

async function hasClaudeLocalAuth(
  env: NodeJS.ProcessEnv,
  homeDir: string,
  platform: NodeJS.Platform,
  checkKeychain: () => Promise<boolean>,
): Promise<boolean> {
  if (env.ANTHROPIC_API_KEY?.trim()) return true;
  const configDir =
    env.CLAUDE_CONFIG_DIR?.trim() || NodePath.join(homeDir, ".claude");
  const credentialsFile = NodePath.join(configDir, ".credentials.json");
  if (
    await hasJsonKey(
      credentialsFile,
      (obj) =>
        Boolean(obj.claudeAiOauth) ||
        Boolean(obj.oauthAccount) ||
        Boolean(obj.accessToken),
    )
  ) {
    return true;
  }
  const configFiles = [
    NodePath.join(configDir, ".claude.json"),
    NodePath.join(homeDir, ".claude.json"),
  ];
  for (const file of configFiles) {
    if (
      await hasJsonKey(
        file,
        (obj) => Boolean(obj.oauthAccount) || Boolean(obj.primaryApiKey),
      )
    ) {
      return true;
    }
  }
  return checkKeychain();
}

async function hasCodexLocalAuth(
  env: NodeJS.ProcessEnv,
  homeDir: string,
): Promise<boolean> {
  if (env.OPENAI_API_KEY?.trim()) return true;
  const codexHome = env.CODEX_HOME?.trim() || NodePath.join(homeDir, ".codex");
  const authFile = NodePath.join(codexHome, "auth.json");
  return hasJsonKey(
    authFile,
    (obj) =>
      Boolean(obj.OPENAI_API_KEY) ||
      Boolean(obj.tokens) ||
      Boolean(obj.access_token) ||
      Object.keys(obj).length > 0,
  );
}

export async function detectLocalCliProviders(
  deps: LocalCliDeps = {},
): Promise<LocalCliDetectionResult> {
  const env = deps.env ?? process.env;
  const homeDir = deps.homeDir ?? NodeOS.homedir();
  const platform = deps.platform ?? process.platform;
  const resolveBinary =
    deps.resolveBinary ?? ((name) => defaultResolveBinary(name, env, homeDir));
  const checkKeychain =
    deps.checkClaudeKeychain ?? (() => defaultCheckClaudeKeychain(platform));

  const [claudeBin, codexBin] = await Promise.all([
    resolveBinary("claude"),
    resolveBinary("codex"),
  ]);

  const [claudeAuthed, codexAuthed] = await Promise.all([
    claudeBin
      ? hasClaudeLocalAuth(env, homeDir, platform, checkKeychain)
      : Promise.resolve(false),
    codexBin ? hasCodexLocalAuth(env, homeDir) : Promise.resolve(false),
  ]);

  const providers: GhosttyHudProviderInfo[] = [
    {
      provider: "claude",
      displayName: "Claude",
      connected: claudeAuthed,
      model: claudeAuthed ? "local-cli" : null,
    },
    {
      provider: "chatgpt",
      displayName: "ChatGPT",
      connected: codexAuthed,
      model: codexAuthed ? "local-cli" : null,
    },
  ];
  const defaultProvider: "claude" | "chatgpt" | null = claudeAuthed
    ? "claude"
    : codexAuthed
      ? "chatgpt"
      : null;

  return {
    providers,
    defaultProvider,
    binaries: { claude: claudeBin, codex: codexBin },
  };
}

function extractClaudeLineText(
  line: string,
  emitted: string,
): { readonly nextText: string; readonly error?: string } | null {
  const trimmed = line.trim();
  if (!trimmed) return null;
  let msg: Record<string, unknown>;
  try {
    const parsed = JSON.parse(trimmed) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
      return null;
    msg = parsed as Record<string, unknown>;
    // coercion-ok: An invalid streaming line is not a provider event.
  } catch {
    return null;
  }

  if (
    msg.type === "stream_event" &&
    msg.event &&
    typeof msg.event === "object"
  ) {
    const event = msg.event as Record<string, unknown>;
    if (
      event.type === "content_block_delta" &&
      event.delta &&
      typeof event.delta === "object" &&
      (event.delta as Record<string, unknown>).type === "text_delta" &&
      typeof (event.delta as Record<string, unknown>).text === "string"
    ) {
      return {
        nextText:
          emitted + ((event.delta as Record<string, unknown>).text as string),
      };
    }
    return null;
  }

  if (
    msg.type === "assistant" &&
    msg.message &&
    typeof msg.message === "object"
  ) {
    const content = (msg.message as Record<string, unknown>).content;
    if (Array.isArray(content)) {
      const text = content
        .filter((part): part is { type: "text"; text: string } =>
          Boolean(
            part &&
            typeof part === "object" &&
            (part as Record<string, unknown>).type === "text" &&
            typeof (part as Record<string, unknown>).text === "string",
          ),
        )
        .map((part) => part.text)
        .join("");
      if (text.length > emitted.length) {
        return { nextText: text };
      }
    }
    return null;
  }

  if (msg.type === "result") {
    const isError = msg.is_error === true || msg.subtype !== "success";
    const resultText = typeof msg.result === "string" ? msg.result : "";
    if (isError) {
      return {
        nextText: emitted,
        error: resultText || "Claude CLI could not suggest a command.",
      };
    }
    if (!emitted && resultText) {
      return { nextText: resultText };
    }
  }
  return null;
}

function extractCodexLineText(
  line: string,
  emitted: string,
): { readonly nextText: string; readonly error?: string } | null {
  const trimmed = line.trim();
  if (!trimmed) return null;
  let event: Record<string, unknown>;
  try {
    const parsed = JSON.parse(trimmed) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
      return null;
    event = parsed as Record<string, unknown>;
    // coercion-ok: An invalid streaming line is not a provider event.
  } catch {
    return null;
  }

  if (event.type === "error" && typeof event.message === "string") {
    return { nextText: emitted, error: event.message };
  }
  if (
    event.type === "turn.failed" &&
    event.error &&
    typeof event.error === "object" &&
    typeof (event.error as Record<string, unknown>).message === "string"
  ) {
    return {
      nextText: emitted,
      error: (event.error as Record<string, unknown>).message as string,
    };
  }
  if (
    event.type === "item.agentMessage.delta" &&
    typeof event.delta === "string"
  ) {
    return { nextText: emitted + event.delta };
  }
  if (
    (event.type === "item.updated" || event.type === "item.completed") &&
    event.item &&
    typeof event.item === "object" &&
    (event.item as Record<string, unknown>).type === "agent_message" &&
    typeof (event.item as Record<string, unknown>).text === "string"
  ) {
    const text = (event.item as Record<string, unknown>).text as string;
    if (text.length > emitted.length) {
      return { nextText: text };
    }
  }
  return null;
}

export async function streamLocalCliSuggestion(
  input: LocalCliSuggestionInput,
  onEvent: (event: LocalCliStreamEvent) => void,
  signal: AbortSignal,
  deps: LocalCliDeps = {},
): Promise<void> {
  const env = deps.env ?? process.env;
  const detection = await detectLocalCliProviders(deps);
  const requestedConnected = detection.providers.find(
    (entry) => entry.provider === input.provider && entry.connected,
  );
  const chosenProvider =
    requestedConnected?.provider ?? detection.defaultProvider;
  if (!chosenProvider) {
    onEvent({
      type: "error",
      message:
        "Connect Claude or ChatGPT, or sign in with the claude or codex CLI.",
    });
    return;
  }

  const binary =
    chosenProvider === "claude"
      ? detection.binaries.claude
      : detection.binaries.codex;
  if (!binary) {
    onEvent({
      type: "error",
      message: `${chosenProvider === "claude" ? "Claude" : "Codex"} CLI was not found on PATH.`,
    });
    return;
  }

  const userPrompt = buildStandaloneUserPrompt(input);
  const spawnArgs =
    chosenProvider === "claude"
      ? [
          "-p",
          "--output-format",
          "stream-json",
          "--include-partial-messages",
          "--verbose",
          "--safe-mode",
          "--tools",
          "",
          "--strict-mcp-config",
          "--mcp-config",
          '{"mcpServers":{}}',
          "--settings",
          '{"disableAllHooks":true}',
          "--disable-slash-commands",
          "--no-session-persistence",
          "--permission-mode",
          "dontAsk",
          "--system-prompt",
          STANDALONE_SYSTEM_PROMPT,
        ]
      : [
          "exec",
          ...CODEX_NO_PLUGIN_ARGS,
          "--json",
          "--ephemeral",
          "--skip-git-repo-check",
          "-s",
          "read-only",
          "--config",
          'model_reasoning_effort="low"',
          "-",
        ];
  const stdinPayload =
    chosenProvider === "claude"
      ? userPrompt
      : `${STANDALONE_SYSTEM_PROMPT}\n\n${userPrompt}`;

  const tempDir = await NodeFSP.mkdtemp(
    NodePath.join(NodeOS.tmpdir(), "an-ghostty-cli-"),
  );
  const spawnFn =
    deps.spawnProcess ??
    ((command, args, options) =>
      NodeChildProcess.spawn(command, [...args], {
        cwd: options.cwd,
        env: options.env,
        stdio: ["pipe", "pipe", "ignore"],
      }));

  try {
    await new Promise<void>((resolve) => {
      if (signal.aborted) {
        resolve();
        return;
      }

      const child = spawnFn(binary, spawnArgs, { cwd: tempDir, env });
      let buffer = "";
      let emitted = "";
      let streamError: string | null = null;
      let finished = false;

      const cleanup = () => {
        clearTimeout(timeout);
        signal.removeEventListener("abort", onAbort);
      };

      const onAbort = () => {
        if (!finished) {
          finished = true;
          cleanup();
          child.kill("SIGTERM");
          resolve();
        }
      };

      const timeout = setTimeout(() => {
        if (!finished) {
          finished = true;
          cleanup();
          child.kill("SIGTERM");
          onEvent({
            type: "error",
            message: `${chosenProvider === "claude" ? "Claude" : "Codex"} CLI request timed out.`,
          });
          resolve();
        }
      }, LOCAL_CLI_TIMEOUT_MS);

      signal.addEventListener("abort", onAbort, { once: true });

      const processLine = (line: string) => {
        const extracted =
          chosenProvider === "claude"
            ? extractClaudeLineText(line, emitted)
            : extractCodexLineText(line, emitted);
        if (!extracted) return;
        if (extracted.error) {
          streamError = extracted.error;
          return;
        }
        if (extracted.nextText !== emitted) {
          emitted = extracted.nextText;
          const parsed = parseLocalCliOutput(emitted);
          onEvent({
            type: "delta",
            command: parsed.command,
            explanation: parsed.explanation,
            needsEditor: parsed.needsEditor,
          });
        }
      };

      child.stdout?.on("data", (chunk: Buffer | string) => {
        if (finished || signal.aborted) return;
        buffer += chunk.toString();
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) processLine(line);
      });

      child.once("error", () => {
        if (finished) return;
        finished = true;
        cleanup();
        onEvent({
          type: "error",
          message: `Could not launch ${chosenProvider === "claude" ? "claude" : "codex"} CLI.`,
        });
        resolve();
      });

      child.once("close", (code) => {
        if (finished) return;
        finished = true;
        cleanup();
        if (buffer.trim()) processLine(buffer);
        if (signal.aborted) {
          resolve();
          return;
        }
        if (streamError && !emitted) {
          onEvent({ type: "error", message: streamError });
          resolve();
          return;
        }
        const parsed = parseLocalCliOutput(emitted);
        if (parsed.command) {
          onEvent({
            type: "done",
            command: parsed.command,
            explanation: parsed.explanation,
            needsEditor: parsed.needsEditor,
          });
        } else {
          onEvent({
            type: "error",
            message:
              streamError ||
              (code && code !== 0
                ? `${chosenProvider === "claude" ? "Claude" : "Codex"} CLI exited with status ${code}.`
                : "No shell command was suggested. Try rephrasing."),
          });
        }
        resolve();
      });

      if (child.stdin) {
        child.stdin.write(stdinPayload);
        child.stdin.end();
      }
    });
  } finally {
    await NodeFSP.rm(tempDir, { recursive: true, force: true }).catch(() => {});
  }
}
