import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { canonicalModelId } from "../packages/core/src/agent/model-catalog.js";
import { AGENT_MODEL_CONFIG } from "../packages/core/src/agent/model-config.js";

export const GATEWAY_DISCOVER_URL =
  "https://api.builder.io/agent-native/gateway/v1/discover";
export const OPENROUTER_MODELS_URL = "https://openrouter.ai/api/v1/models";
export const NEW_MODEL_WINDOW_DAYS = 60;

const FRONTIER_MODEL = /^(openai\/gpt-\d|anthropic\/claude-|google\/gemini-\d)/;
const NON_CHAT_MODEL = /(image|live|tts|audio|realtime|embedding|transcribe)/;

export interface ProviderModel {
  id: string;
  createdSeconds: number;
}

export interface ModelLists {
  gateway: readonly string[];
  builder: readonly string[];
  byok: Readonly<Record<"openai" | "anthropic" | "google", readonly string[]>>;
  openrouter: readonly string[];
}

export interface NewProviderModel {
  id: string;
  createdOn: string;
  missingFrom: string[];
}

export interface DriftReport {
  builderMissing: string[];
  builderExtra: string[];
  newProviderModels: NewProviderModel[];
}

export function ourModelLists(gateway: readonly string[]): ModelLists {
  return {
    gateway,
    builder: AGENT_MODEL_CONFIG.builder.supportedModels,
    byok: {
      openai: AGENT_MODEL_CONFIG.aiSdk.openai.supportedModels,
      anthropic: AGENT_MODEL_CONFIG.anthropic.supportedModels,
      google: AGENT_MODEL_CONFIG.aiSdk.google.supportedModels,
    },
    openrouter: AGENT_MODEL_CONFIG.aiSdk.openrouter.supportedModels,
  };
}

function canonicalSet(ids: readonly string[]): Set<string> {
  return new Set(ids.map(canonicalModelId));
}

export function findDrift(
  lists: ModelLists,
  providerModels: readonly ProviderModel[],
  ignored: Readonly<Record<string, string>>,
  now: Date,
): DriftReport {
  const builder = new Set(lists.builder);
  const gateway = new Set(lists.gateway);
  const builderMissing = lists.gateway.filter((id) => !builder.has(id));
  const builderExtra = lists.builder.filter((id) => !gateway.has(id));

  const known = {
    gateway: canonicalSet(lists.gateway),
    openai: canonicalSet(lists.byok.openai),
    anthropic: canonicalSet(lists.byok.anthropic),
    google: canonicalSet(lists.byok.google),
    openrouter: canonicalSet(lists.openrouter),
  };
  const providerLabels = {
    openai: "OpenAI key",
    anthropic: "Anthropic key",
    google: "Google key",
  } as const;
  const windowStart =
    now.getTime() / 1000 - NEW_MODEL_WINDOW_DAYS * 24 * 60 * 60;

  const newProviderModels: NewProviderModel[] = [];
  for (const model of providerModels) {
    if (model.id.includes(":")) continue;
    if (!FRONTIER_MODEL.test(model.id) || NON_CHAT_MODEL.test(model.id)) {
      continue;
    }
    if (model.createdSeconds < windowStart) continue;
    const canonical = canonicalModelId(model.id);
    if (Object.hasOwn(ignored, canonical)) continue;
    const provider = model.id.split("/")[0] as keyof typeof providerLabels;
    const missingFrom = [
      ...(known.gateway.has(canonical) ? [] : ["Builder gateway"]),
      ...(known[provider].has(canonical) ? [] : [providerLabels[provider]]),
      ...(known.openrouter.has(canonical) ? [] : ["OpenRouter key"]),
    ];
    if (missingFrom.length === 0) continue;
    newProviderModels.push({
      id: model.id,
      createdOn: new Date(model.createdSeconds * 1000)
        .toISOString()
        .slice(0, 10),
      missingFrom,
    });
  }
  newProviderModels.sort(
    (a, b) =>
      b.createdOn.localeCompare(a.createdOn) || a.id.localeCompare(b.id),
  );

  return { builderMissing, builderExtra, newProviderModels };
}

export function hasDrift(report: DriftReport): boolean {
  return (
    report.builderMissing.length > 0 ||
    report.builderExtra.length > 0 ||
    report.newProviderModels.length > 0
  );
}

export function formatReport(report: DriftReport): string {
  if (!hasDrift(report)) {
    return "Every picker offers the gateway's models and every recent OpenAI, Anthropic and Google model.\n";
  }
  const lines: string[] = [];
  if (report.builderMissing.length > 0 || report.builderExtra.length > 0) {
    lines.push(
      "## Builder engine vs the gateway",
      "",
      `The Builder engine's \`supportedModels\` (packages/core/src/agent/model-config.ts) should match the gateway's [discover](${GATEWAY_DISCOVER_URL}) list.`,
      "",
    );
    for (const id of report.builderMissing) {
      lines.push(
        `- [ ] \`${id}\`: the gateway serves it; the picker doesn't offer it`,
      );
    }
    for (const id of report.builderExtra) {
      lines.push(
        `- [ ] \`${id}\`: the picker offers it; the gateway no longer advertises it`,
      );
    }
    lines.push("");
  }
  if (report.newProviderModels.length > 0) {
    lines.push(
      `## Provider models from the last ${NEW_MODEL_WINDOW_DAYS} days`,
      "",
      `From [OpenRouter's model list](${OPENROUTER_MODELS_URL}). Builder gateway gaps are fixed in ai-services (\`packages/service/gateway/catalog.ts\` and \`genai/llm/model-configs.ts\`); key gaps in model-config.ts here. A model we skip on purpose goes in scripts/model-drift-ignore.json with the reason.`,
      "",
      "| Model | Released | Missing from |",
      "| --- | --- | --- |",
    );
    for (const model of report.newProviderModels) {
      lines.push(
        `| \`${model.id}\` | ${model.createdOn} | ${model.missingFrom.join(", ")} |`,
      );
    }
    lines.push("");
  }
  return lines.join("\n");
}

async function fetchJson(url: string): Promise<unknown> {
  const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return response.json();
}

export function parseGatewayModels(body: unknown): string[] {
  const models = (body as { models?: unknown }).models;
  if (!Array.isArray(models)) throw new Error("discover returned no models");
  return models.map((model) => {
    const id = (model as { publicId?: unknown }).publicId;
    if (typeof id !== "string") throw new Error("discover model has no id");
    return id;
  });
}

export function parseOpenRouterModels(body: unknown): ProviderModel[] {
  const data = (body as { data?: unknown }).data;
  if (!Array.isArray(data)) throw new Error("OpenRouter returned no data");
  return data.map((model) => {
    const { id, created } = model as { id?: unknown; created?: unknown };
    if (typeof id !== "string" || typeof created !== "number") {
      throw new Error(`OpenRouter model without id or created: ${String(id)}`);
    }
    return { id, createdSeconds: created };
  });
}

export function shouldPost(report: DriftReport, now: Date): boolean {
  if (!hasDrift(report)) return false;
  if (now.getUTCDay() === 1) return true;
  const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
  return report.newProviderModels.some((model) => model.createdOn >= yesterday);
}

export function formatSlack(report: DriftReport, runUrl: string): string {
  const lines = ["Model drift: models our pickers don't offer yet"];
  if (report.builderMissing.length > 0) {
    lines.push(
      `• The gateway serves these, the agent-native Builder picker doesn't: ${report.builderMissing.join(", ")}`,
    );
  }
  if (report.builderExtra.length > 0) {
    lines.push(
      `• The agent-native Builder picker offers these, the gateway no longer advertises them: ${report.builderExtra.join(", ")}`,
    );
  }
  for (const model of report.newProviderModels) {
    lines.push(
      `• ${model.id} (released ${model.createdOn}) is missing from: ${model.missingFrom.join(", ")}`,
    );
  }
  lines.push(`Full report: <${runUrl}|workflow run>`);
  return lines.join("\n");
}

async function postSlack(text: string): Promise<void> {
  const token = process.env.QA_SLACK_BOT_TOKEN?.trim();
  const channel = process.env.SLACK_CHANNEL?.trim();
  if (!token || !channel) {
    throw new Error("QA_SLACK_BOT_TOKEN and SLACK_CHANNEL are required.");
  }
  const response = await fetch("https://slack.com/api/chat.postMessage", {
    method: "POST",
    headers: {
      "content-type": "application/json; charset=utf-8",
      authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      channel,
      text,
      unfurl_links: false,
      unfurl_media: false,
    }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) {
    throw new Error(`Slack chat.postMessage returned HTTP ${response.status}.`);
  }
  const result = (await response.json()) as { ok?: boolean; error?: string };
  if (!result.ok) {
    throw new Error(
      `Slack chat.postMessage failed: ${result.error ?? "no error returned"}.`,
    );
  }
}

async function main(): Promise<void> {
  const ignorePath = fileURLToPath(
    new URL("./model-drift-ignore.json", import.meta.url),
  );
  const ignored = JSON.parse(readFileSync(ignorePath, "utf8")) as Record<
    string,
    string
  >;
  const [gateway, providerModels] = await Promise.all([
    fetchJson(GATEWAY_DISCOVER_URL).then(parseGatewayModels),
    fetchJson(OPENROUTER_MODELS_URL).then(parseOpenRouterModels),
  ]);
  const now = new Date();
  const report = findDrift(
    ourModelLists(gateway),
    providerModels,
    ignored,
    now,
  );
  process.stdout.write(formatReport(report));
  if (!process.argv.includes("--send")) {
    if (hasDrift(report)) process.exitCode = 1;
    return;
  }
  if (!shouldPost(report, now)) return;
  const { GITHUB_SERVER_URL, GITHUB_REPOSITORY, GITHUB_RUN_ID } = process.env;
  const runUrl = `${GITHUB_SERVER_URL}/${GITHUB_REPOSITORY}/actions/runs/${GITHUB_RUN_ID}`;
  await postSlack(formatSlack(report, runUrl));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await main();
}
