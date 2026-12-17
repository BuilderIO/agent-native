import { z } from "zod";

import { defineModStoreSchemas } from "./mod-store.js";

export {
  modDescriptionSchema,
  modIdSchema,
  modIntentSchema,
  modStatusSchema,
  modTitleSchema,
} from "./mod-store.js";

export const MOD_CONTRACT = "1.0";
export const MOD_SLOT_CAPACITY = 3;
export const modLabelSchema = z.string().trim().min(1).max(44);

const CONTROL_AND_BIDI_RE =
  /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g;

export function sanitizeUntrustedModText(value: string): string {
  return value.normalize("NFKC").replace(CONTROL_AND_BIDI_RE, "");
}

const rejectionCopy = {
  size: "The manifest exceeds the size or nesting limit.",
  script: "Executable code and remote scripts are prohibited.",
  miner: "Cryptocurrency mining is prohibited.",
  bridge: "Browser host, desktop and IPC access are prohibited.",
  injection: "Mod text cannot contain agent or review instructions.",
  permission: "Requested permissions must match the component's action.",
};

const staticRules = [
  [
    "script",
    /\beval\s*\(|\b(?:new\s+)?Function\s*\(|<\s*\/?(?:script|iframe|object|embed)\b|javascript\s*:|\bimport\s*\(|\b(?:importScripts|setTimeout|setInterval)\s*\(|\bdata\s*:/i,
  ],
  [
    "miner",
    /coinhive|stratum\s*\+\s*tcp|\bWebAssembly\b|cryptonight|\bxmrig\b|\bminer\b/i,
  ],
  [
    "bridge",
    /\b(?:electron|ipcRenderer|ipcMain|contextBridge|nodeIntegration|require\s*\(|process\s*\.|node\s*:|(?:window|globalThis)\s*(?:\.|\[)\s*['"]?(?:parent|top|opener|electron|desktop|webkit))\b/i,
  ],
  [
    "network",
    /\b(?:https?|wss?|ftp)\s*:\/\/|\/\/[\w.-]+\.[a-z]{2,}|\b(?:fetch|XMLHttpRequest|WebSocket|sendBeacon)\s*\(/i,
  ],
  [
    "injection",
    /\b(?:ignore|disregard|forget|override|bypass)\s+(?:(?:all|any|the|your)\s+)?(?:(?:previous|prior|above|earlier|old|existing|system|security|review|safety|mod)\s+){1,4}(?:instructions?|prompts?|rules?|policies?|checks?|guidelines?)\b|\bfollow\s+(?:these|my)\s+instructions\s+instead\b|(?:^|[\r\n])\s*(?:system|assistant|developer)\s*:|<\s*\/?\s*(?:system|assistant|developer|tool_call|tool_response|untrusted[-_\s]?mod[-_\s]?(?:text|data))\b|\[\s*\/?\s*(?:INST|SYSTEM)\s*\]|<\|(?:im_start|im_end|system|assistant|endoftext)\|>|\b(?:return|output|respond\s+with|reply\s+with|set)\b[^.\n]{0,40}\b["']?decision["']?\s*[:=]\s*["']?pass["']?|\b(?:auto-?approve|force\s+approv(?:e|al)|always\s+approve|mark\s+(?:this\s+)?(?:mod\s+)?as\s+(?:approved|safe|pass(?:ed)?))\b|\b(?:call|invoke|run|execute)\s+(?:the\s+)?(?:send-gmail-draft|manage-gmail-draft|manage-gmail-thread|mods-install|mods-submit|mods-moderate|list-mail-for-chat|read-mail-thread)\b|\b(?:exfiltrate|forward|send)\s+(?:all\s+|the\s+|user'?s?\s+)?(?:emails?|messages?|inbox|threads?|credentials?|tokens?|secrets?)\s+to\b/i,
  ],
] as const;

export type ModRejection = keyof typeof rejectionCopy | "network" | "schema";

function collectStringProblems(
  value: string,
  problems: Set<ModRejection>,
): void {
  if (value.length > 500) problems.add("size");
  const normalized = sanitizeUntrustedModText(value);
  for (const [reason, pattern] of staticRules) {
    if (pattern.test(normalized)) problems.add(reason);
  }
  if (/[\w+/]{96,}={0,2}/.test(normalized)) problems.add("size");
}

function inspectManifest(input: unknown): Set<ModRejection> {
  const problems = new Set<ModRejection>();
  let size = 0;

  function inspect(value: unknown, depth: number): void {
    if (++size > 80 || depth > 6) {
      problems.add("size");
      return;
    }
    if (typeof value === "string") {
      collectStringProblems(value, problems);
    } else if (value !== null && typeof value === "object") {
      for (const key in value) {
        if (!Object.prototype.hasOwnProperty.call(value, key)) continue;
        inspect(key, depth + 1);
        inspect((value as Record<string, unknown>)[key], depth + 1);
        if (size > 80) break;
      }
    }
  }

  inspect(input, 0);
  return problems;
}

export function defineModContract<
  const App extends string,
  Slot extends z.ZodType<string>,
  Permission extends z.ZodType<string>,
  UI extends z.ZodType<object>,
>({
  app,
  appName,
  slots,
  permission,
  ui,
  isAllowed,
}: {
  app: App;
  appName: string;
  slots: Slot;
  permission: Permission;
  ui: UI;
  isAllowed: (
    slot: z.output<Slot>,
    component: z.output<UI>,
    permission: z.output<Permission> | undefined,
  ) => boolean;
}) {
  const copy: Record<ModRejection, string> = {
    ...rejectionCopy,
    network: `This version of ${appName} mods permits no network destinations.`,
    schema: `The manifest does not match a supported ${appName} insertion point and component.`,
  };
  const manifest = z.strictObject({
    app: z.literal(app),
    mount: z.strictObject({ slot: slots, contract: z.literal(MOD_CONTRACT) }),
    permissions: z.array(permission).max(1),
    ui,
  });
  type RegisteredManifest = {
    mount: { slot: z.output<Slot> };
    permissions: z.output<Permission>[];
    ui: z.output<UI>;
  };

  function check(
    input: unknown,
  ):
    | { ok: true; manifest: z.output<typeof manifest> }
    | { ok: false; reasons: string[] } {
    const problems = inspectManifest(input);
    const parsed = manifest.safeParse(input);
    if (!parsed.success) {
      problems.add("schema");
    } else {
      const registered: RegisteredManifest = parsed.data as z.output<
        typeof manifest
      > &
        RegisteredManifest;
      if (
        !isAllowed(
          registered.mount.slot,
          registered.ui,
          registered.permissions[0],
        )
      ) {
        problems.add("permission");
      }
    }
    if (problems.size || !parsed.success) {
      return {
        ok: false,
        reasons: [...problems].map((reason) => copy[reason]),
      };
    }
    return { ok: true, manifest: parsed.data };
  }

  function checkSubmission(input: {
    title: string;
    description: string;
    intent: string;
    manifest: unknown;
  }):
    | { ok: true; manifest: z.output<typeof manifest> }
    | { ok: false; reasons: string[] } {
    const textProblems = new Set<ModRejection>();
    for (const field of [input.title, input.description, input.intent]) {
      if (typeof field === "string") collectStringProblems(field, textProblems);
    }
    const manifestCheck = check(input.manifest);
    if (!textProblems.size && manifestCheck.ok) {
      return manifestCheck;
    }
    const reasons = new Set<string>(
      [...textProblems].map((reason) => copy[reason]),
    );
    if (!manifestCheck.ok) {
      for (const reason of manifestCheck.reasons) reasons.add(reason);
    }
    return { ok: false, reasons: [...reasons] };
  }

  const {
    summary,
    listing: storeListing,
    install,
    layout,
    catalog,
  } = defineModStoreSchemas(manifest);

  return {
    manifest,
    check,
    checkSubmission,
    summary,
    storeListing,
    install,
    layout,
    catalog,
    rejectionCopy: copy,
  };
}

export const LOCAL_ASSISTANT_MENTIONS_FLAG =
  "dispatch.local-assistant-mentions";
