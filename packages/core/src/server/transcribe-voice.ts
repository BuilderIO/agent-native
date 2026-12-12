/**
 * POST /_agent-native/transcribe-voice
 *
 * Receives an audio blob from the agent sidebar composer and forwards it to
 * the configured transcription provider. Returns `{ text }` on success,
 * `{ error }` on failure.
 *
 * Key resolution order for BYOK providers:
 *   1. Request-scoped encrypted secret (`app_secrets`: user, org, workspace).
 *   2. Env var fallback only outside authenticated request contexts.
 *
 * If no server provider is configured, returns 400 with an error the
 * composer UI can surface (the client falls back to Web Speech when possible).
 *
 * This is a framework route rather than a `defineAction` because multipart
 * audio bodies aren't a clean fit for the action contract (actions are
 * typed JSON-in / JSON-out).
 */

import {
  defineEventHandler,
  getMethod,
  readMultipartFormData,
  setResponseStatus,
  type H3Event,
} from "h3";

import { createBuilderEngine } from "../agent/engine/builder-engine.js";
import { appStateSessionIdForUser } from "../application-state/script-helpers.js";
import { appStateGet } from "../application-state/store.js";
import {
  getOrgContext,
  hasForbiddenOrgScope,
  hasOrgScopeResolutionUnavailable,
} from "../org/context.js";
import { transcribeWithBuilder } from "../transcription/builder-transcription.js";
import {
  applyVoiceContextReplacements,
  buildVoiceGuidanceBlock,
  parseVoiceContextPack,
  voiceContextTermsOnly,
  type VoiceContextPack,
} from "../voice/index.js";
import { getSession } from "./auth.js";
import {
  gatewayLaneUnavailableMessage,
  resolveHasBuilderGatewayCredential,
} from "./credential-provider.js";
import { runWithRequestContext } from "./request-context.js";
import { isSameOriginRequest } from "./request-origin.js";
import {
  GEMINI_API_KEY,
  resolveSecretWithAliases,
} from "./secret-key-aliases.js";
import {
  readServiceProviderChoice,
  serviceProviderOrder,
  type ServiceProviderId,
} from "./service-providers.js";

const WHISPER_URL = "https://api.openai.com/v1/audio/transcriptions";
const GROQ_URL = "https://api.groq.com/openai/v1/audio/transcriptions";
const GROQ_CHAT_URL = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_MODEL = "whisper-large-v3-turbo";
const GROQ_CLEANUP_MODEL = "openai/gpt-oss-120b";
const OPENAI_MODEL = "gpt-transcribe";
const OPENAI_CHAT_URL = "https://api.openai.com/v1/chat/completions";
const OPENAI_CLEANUP_MODEL = "gpt-6-luna";
const MAX_AUDIO_BYTES = 25 * 1024 * 1024;
const MAX_TRANSCRIPT_CHARS = 150_000;
const BUILDER_GEMINI_TRANSCRIPTION_MODEL = "gemini-3-1-flash-lite";
const BUILDER_CLEANUP_MODEL = "gpt-6-luna";

const GEMINI_MODEL = "gemini-3.1-flash-lite";
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

/**
 * Derive an AbortSignal that fires when the client disconnects mid-request
 * (e.g. the desktop client's own 8s ceiling firing before a provider call's
 * longer timeout). Without this, an abandoned client connection leaves the
 * server-side provider fetch running for its full timeout, burning provider
 * quota/cost on a response nobody will read. Never listen for the Node
 * IncomingMessage's own `close`: it fires as soon as the body is fully read,
 * which would abort every provider call made after `readMultipartFormData`.
 * The web request's signal (srvx derives it from the response's `close`
 * without `writableEnded`) only fires on a real disconnect. Returns undefined
 * when the runtime exposes no request signal, so callers fall back to their
 * existing timeout-only signal.
 */
function clientDisconnectSignal(event: H3Event): AbortSignal | undefined {
  return event.req?.signal;
}

function withClientAbort(
  timeoutSignal: AbortSignal,
  clientAbortSignal?: AbortSignal,
): AbortSignal {
  return clientAbortSignal
    ? AbortSignal.any([timeoutSignal, clientAbortSignal])
    : timeoutSignal;
}

export function createTranscribeVoiceHandler() {
  return defineEventHandler(async (event: H3Event) => {
    if (getMethod(event) !== "POST") {
      setResponseStatus(event, 405);
      return { error: "Method not allowed" };
    }
    if (!isSameOriginRequest(event)) {
      setResponseStatus(event, 403);
      return { error: "Cross-origin request rejected" };
    }

    const clientAbort = clientDisconnectSignal(event);

    const parts = await readMultipartFormData(event).catch(() => null);
    const audio = parts?.find((p) => p.name === "audio");
    const textPart = parts?.find((p) => p.name === "text");
    const transcriptText = textPart?.data
      ? sanitizeTranscriptText(Buffer.from(textPart.data).toString("utf8"))
      : undefined;
    if (!audio?.data?.length && !transcriptText) {
      setResponseStatus(event, 400);
      return { error: "Missing audio or transcript payload" };
    }
    if (audio?.data?.length && audio.data.length > MAX_AUDIO_BYTES) {
      setResponseStatus(event, 413);
      return { error: "Audio too large (max 25 MB)" };
    }

    const languagePart = parts?.find((p) => p.name === "language");
    const language = languagePart?.data
      ? Buffer.from(languagePart.data).toString("utf8").trim().slice(0, 8)
      : undefined;
    const instructionsPart = parts?.find((p) => p.name === "instructions");
    const instructions = instructionsPart?.data
      ? sanitizeInstructions(
          Buffer.from(instructionsPart.data).toString("utf8"),
        )
      : undefined;
    const voiceContextPart = parts?.find(
      (p) => p.name === "voiceContext" || p.name === "contextPack",
    );
    const voiceContext = voiceContextPart?.data
      ? parseVoiceContextPack(
          Buffer.from(voiceContextPart.data).toString("utf8"),
        )
      : undefined;
    const voiceGuidance = buildVoiceGuidanceBlock({
      instructions,
      contextPack: voiceContextTermsOnly(voiceContext),
    });
    const applyVoiceContext = (value: string) =>
      applyVoiceContextReplacements(value, voiceContext).trim();

    const session = await getSession(event);
    if (!session?.email && process.env.NODE_ENV === "production") {
      setResponseStatus(event, 401);
      return { error: "Authentication required" };
    }
    const orgCtx = session?.email ? await getOrgContext(event) : null;
    const requestContext = {
      userEmail: session?.email,
      orgId: orgCtx?.orgId ?? undefined,
    };
    const withRequestContext = async <T>(fn: () => Promise<T>): Promise<T> =>
      requestContext.userEmail
        ? runWithRequestContext(requestContext, fn)
        : fn();
    const hasBuilderCredential = async () =>
      withRequestContext(() => resolveHasBuilderGatewayCredential());
    const transcribeWithBuilderForRequest = (
      opts: Parameters<typeof transcribeWithBuilder>[0],
    ) => withRequestContext(() => transcribeWithBuilder(opts));
    const orgScopeUnresolved =
      !orgCtx?.orgId &&
      (hasForbiddenOrgScope(event) || hasOrgScopeResolutionUnavailable(event));
    const sessionId = session?.email
      ? appStateSessionIdForUser(session.email, orgCtx?.orgId ?? null)
      : "local";
    let providerPref: string | undefined;
    const providerPart = parts?.find((p) => p.name === "provider");
    let providerExplicit = false;
    if (providerPart?.data) {
      const v = Buffer.from(providerPart.data)
        .toString("utf8")
        .trim()
        .toLowerCase();
      if (
        v === "auto" ||
        v === "browser" ||
        v === "builder" ||
        v === "builder-gemini" ||
        v === "gemini" ||
        v === "openai" ||
        v === "groq"
      ) {
        providerExplicit = true;
        providerPref = v === "auto" ? undefined : v;
      }
    }
    if (!providerExplicit && !orgScopeUnresolved) {
      try {
        const prefs = await appStateGet(sessionId, "voice-transcription-prefs");
        providerPref = (
          prefs as { provider?: string; value?: { provider?: string } } | null
        )?.provider;
        providerPref ??= (prefs as { value?: { provider?: string } } | null)
          ?.value?.provider;
      } catch {
        /* fall through — default to fallback chain */
      }
    }

    if (providerPref === "browser" && !transcriptText) {
      setResponseStatus(event, 400);
      return {
        error:
          'Voice provider is set to "browser" (Web Speech API only). Change the preference in Settings → Voice Transcription to use a server-side provider.',
      };
    }

    async function resolveApiKey(key: string): Promise<string | undefined> {
      return (
        (await withRequestContext(() => resolveSecretWithAliases(key))) ??
        undefined
      );
    }

    if (transcriptText) {
      return await cleanupTranscriptText({
        event,
        text: transcriptText,
        instructions: voiceGuidance,
        contextPack: voiceContext,
        providerPref,
        hasBuilderCredential,
        withRequestContext,
        resolveApiKey,
        clientAbortSignal: clientAbort,
      });
    }

    if (!audio?.data?.length) {
      setResponseStatus(event, 400);
      return { error: "Missing audio payload" };
    }

    const mime = audio.type || "audio/webm";
    const audioBytes = new Uint8Array(
      audio.data.buffer,
      audio.data.byteOffset,
      audio.data.byteLength,
    );

    // Prefer a local on-device engine when one is configured on loopback, so
    // recorded audio stays on the machine. If it is unreachable or returns
    // nothing we fall through to the provider chain below; the documented
    // consequence is that a local failure can then send the same audio to a
    // cloud provider.
    const localBaseUrl = localTranscribeBaseUrl();
    if (localBaseUrl) {
      try {
        const localText = await transcribeWithLocalLoopback({
          baseUrl: localBaseUrl,
          audioBytes,
          mime,
          language: language || undefined,
          instructions: voiceGuidance,
          clientAbortSignal: clientAbort,
        });
        const trimmed = applyVoiceContext(localText);
        if (trimmed) return { text: trimmed };
        console.warn(
          "[transcribe-voice] local engine returned empty text — falling through to providers",
        );
      } catch (err) {
        console.warn(
          "[transcribe-voice] local engine failed, falling through:",
          err instanceof Error ? err.message : err,
        );
      }
    }

    let builderError: string | null = null;

    if (providerPref === "gemini") {
      const geminiKey = await resolveApiKey(GEMINI_API_KEY);
      if (!geminiKey) {
        setResponseStatus(event, 400);
        return {
          error:
            "Gemini is selected but no Gemini API key (GOOGLE_GENERATIVE_AI_API_KEY) is configured. Add it in Settings → API Keys, or change the provider preference.",
        };
      }
      try {
        const text = await transcribeWithGemini({
          audioBytes,
          mimeType: mime,
          apiKey: geminiKey,
          language: language || undefined,
          instructions: voiceGuidance,
          clientAbortSignal: clientAbort,
        });
        const trimmed = applyVoiceContext(text);
        if (!trimmed) {
          setResponseStatus(event, 502);
          return { error: "Gemini returned an empty transcript." };
        }
        return { text: trimmed };
      } catch (err) {
        setResponseStatus(event, 502);
        return {
          error: `Gemini transcription failed: ${(err as Error)?.message ?? String(err)}`,
        };
      }
    }

    if (providerPref === "builder" || providerPref === "builder-gemini") {
      const label =
        providerPref === "builder-gemini"
          ? "Builder Gemini Flash-Lite"
          : "Builder";
      if (!(await hasBuilderCredential())) {
        setResponseStatus(event, 400);
        return {
          error: gatewayLaneUnavailableMessage(
            `${label} is selected but Builder.io is not connected. Sign in to Builder.io (free tier available) in Settings, or change the provider preference.`,
          ),
        };
      }
      try {
        const result = await transcribeWithBuilderForRequest({
          audioBytes,
          mimeType: mime,
          model:
            providerPref === "builder-gemini"
              ? BUILDER_GEMINI_TRANSCRIPTION_MODEL
              : undefined,
          language: language || undefined,
          instructions: voiceGuidance,
        });
        return { text: applyVoiceContext(result.text ?? "") };
      } catch (err) {
        const message = (err as Error)?.message ?? String(err);
        if (message.includes("credits exhausted")) {
          setResponseStatus(event, 402);
          return { error: gatewayLaneUnavailableMessage(message) };
        }
        setResponseStatus(event, 502);
        return {
          error: gatewayLaneUnavailableMessage(
            `${label} transcription failed: ${message}`,
          ),
        };
      }
    }

    if (providerPref === "groq") {
      const groqKey = await resolveApiKey("GROQ_API_KEY");
      if (!groqKey) {
        setResponseStatus(event, 400);
        return {
          error:
            "Groq is selected but GROQ_API_KEY is not configured. Add it in Settings → API Keys, or change the provider preference.",
        };
      }
      return await callWhisperCompat({
        event,
        provider: whisperProvider("groq", groqKey),
        audioBytes,
        mime,
        language,
        instructions: voiceGuidance,
        contextPack: voiceContext,
        clientAbortSignal: clientAbort,
      });
    }

    // Builder Gemini Flash-Lite → Gemini BYOK → Groq → OpenAI Whisper, with
    // the organization's Voice input choice (Settings › Infrastructure) moved
    // to the front. A member's own single-provider preference above wins over
    // it; the legacy "openai" preference skips straight to Whisper.
    let orgVoiceProvider: ServiceProviderId<"voice"> | null = null;
    if (!providerPref || providerPref === "auto") {
      try {
        orgVoiceProvider = await readServiceProviderChoice("voice", {
          orgId: requestContext.orgId ?? null,
        });
      } catch (err) {
        console.error(
          "[transcribe-voice] Could not read the organization's voice provider:",
          (err as Error)?.message ?? err,
        );
        setResponseStatus(event, 503);
        return {
          error:
            "Couldn't read the organization's voice input provider. Try again.",
        };
      }
    }
    const chain: ServiceProviderId<"voice">[] =
      providerPref === "openai"
        ? ["openai"]
        : serviceProviderOrder("voice", orgVoiceProvider);

    for (const candidate of chain) {
      if (candidate === "builder") {
        // First in the default order when Builder is connected. This lets
        // users try Gemini 3.1 Flash-Lite without bringing their own key.
        if (!(await hasBuilderCredential())) continue;
        try {
          const result = await transcribeWithBuilderForRequest({
            audioBytes,
            mimeType: mime,
            model: BUILDER_GEMINI_TRANSCRIPTION_MODEL,
            language: language || undefined,
            instructions: voiceGuidance,
          });
          return { text: applyVoiceContext(result.text ?? "") };
        } catch (err) {
          const message = (err as Error)?.message ?? String(err);
          // Surface 402 (credits exhausted) as a 402 so the client can show
          // a specific upgrade prompt.
          if (message.includes("credits exhausted")) {
            setResponseStatus(event, 402);
            return { error: gatewayLaneUnavailableMessage(message) };
          }
          builderError = message;
        }
        continue;
      }

      if (candidate === "gemini") {
        const geminiKey = await resolveApiKey(GEMINI_API_KEY);
        if (!geminiKey) continue;
        try {
          const text = await transcribeWithGemini({
            audioBytes,
            mimeType: mime,
            apiKey: geminiKey,
            language: language || undefined,
            instructions: voiceGuidance,
            clientAbortSignal: clientAbort,
          });
          const trimmed = applyVoiceContext(text);
          if (trimmed) {
            console.log(`[transcribe-voice] Gemini → ${trimmed.length} chars`);
            return { text: trimmed };
          }
          console.warn(
            "[transcribe-voice] Gemini returned empty text — falling through to next provider",
          );
        } catch (err) {
          console.warn(
            "[transcribe-voice] Gemini path failed, falling through:",
            (err as Error)?.message ?? err,
          );
        }
        continue;
      }

      // The first Whisper-compatible provider with a key answers, success or
      // failure, as it did before the organization choice existed.
      const apiKey = await resolveApiKey(WHISPER_PROVIDERS[candidate].keyName);
      if (!apiKey) continue;
      return await callWhisperCompat({
        event,
        provider: whisperProvider(candidate, apiKey),
        audioBytes,
        mime,
        language,
        instructions: voiceGuidance,
        contextPack: voiceContext,
        clientAbortSignal: clientAbort,
      });
    }

    setResponseStatus(event, builderError ? 502 : 400);
    return {
      error: gatewayLaneUnavailableMessage(
        builderError
          ? `Builder transcription failed: ${builderError}. Add GOOGLE_GENERATIVE_AI_API_KEY, GROQ_API_KEY, or OPENAI_API_KEY in Settings → API Keys to enable a fallback provider.`
          : "No voice transcription provider configured. Use Builder.io (free tier available) or add GOOGLE_GENERATIVE_AI_API_KEY / GROQ_API_KEY / OPENAI_API_KEY in Settings → API Keys.",
      ),
    };
  });
}

const WHISPER_PROVIDERS = {
  groq: { endpoint: GROQ_URL, model: GROQ_MODEL, keyName: "GROQ_API_KEY" },
  openai: {
    endpoint: WHISPER_URL,
    model: OPENAI_MODEL,
    keyName: "OPENAI_API_KEY",
  },
} as const;

function whisperProvider(name: "groq" | "openai", apiKey: string) {
  const { endpoint, model } = WHISPER_PROVIDERS[name];
  return { name, endpoint, model, apiKey };
}

async function callWhisperCompat({
  event,
  provider,
  audioBytes,
  mime,
  language,
  instructions,
  contextPack,
  clientAbortSignal,
}: {
  event: H3Event;
  provider: {
    name: "groq" | "openai";
    endpoint: string;
    model: string;
    apiKey: string;
  };
  audioBytes: Uint8Array;
  mime: string;
  language?: string;
  instructions?: string;
  contextPack?: VoiceContextPack;
  clientAbortSignal?: AbortSignal;
}): Promise<{ text: string } | { error: string }> {
  const ext = pickExtension(mime);
  const filename = `composer-voice.${ext}`;

  const form = new FormData();
  form.append(
    "file",
    new Blob([audioBytes as BlobPart], { type: mime }),
    filename,
  );
  form.append("model", provider.model);
  form.append("response_format", "json");
  if (language) {
    if (provider.name === "openai") {
      form.append(
        "languages[]",
        language.split("-")[0]?.toLowerCase() ?? language,
      );
    } else {
      form.append("language", language);
    }
  }
  if (instructions) form.append("prompt", instructions);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45_000);
  try {
    const res = await fetch(provider.endpoint, {
      method: "POST",
      headers: { Authorization: `Bearer ${provider.apiKey}` },
      body: form,
      signal: withClientAbort(controller.signal, clientAbortSignal),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      setResponseStatus(event, res.status === 401 ? 401 : 502);
      return {
        error:
          res.status === 401
            ? `${provider.name} rejected the API key. Update it in Settings → API Keys.`
            : `${provider.name} transcription error ${res.status}: ${text.slice(0, 300)}`,
      };
    }
    const data = (await res.json()) as { text?: string };
    return {
      text: applyVoiceContextReplacements(
        (data.text ?? "").trim(),
        contextPack,
      ).trim(),
    };
  } catch (err) {
    setResponseStatus(event, 502);
    return {
      error:
        (err as Error)?.name === "AbortError"
          ? `${provider.name} transcription timed out after 45 seconds.`
          : `Could not reach ${provider.name}: ${(err as Error)?.message ?? err}`,
    };
  } finally {
    clearTimeout(timeout);
  }
}

async function cleanupTranscriptText({
  event,
  text,
  instructions,
  contextPack,
  providerPref,
  hasBuilderCredential,
  withRequestContext,
  resolveApiKey,
  clientAbortSignal,
}: {
  event: H3Event;
  text: string;
  instructions?: string;
  contextPack?: VoiceContextPack;
  providerPref?: string;
  hasBuilderCredential: () => Promise<boolean>;
  withRequestContext: <T>(fn: () => Promise<T>) => Promise<T>;
  resolveApiKey: (key: string) => Promise<string | undefined>;
  clientAbortSignal?: AbortSignal;
}): Promise<{ text: string } | { error: string }> {
  const original = text.trim();
  if (!original) return { text: "" };
  const finalizeText = (value: string) =>
    applyVoiceContextReplacements(value || original, contextPack).trim();

  if (providerPref === "browser") {
    return { text: finalizeText(original) };
  }

  if (providerPref === "builder" || providerPref === "builder-gemini") {
    if (!(await hasBuilderCredential())) {
      setResponseStatus(event, 400);
      return {
        error: gatewayLaneUnavailableMessage(
          "Builder.io cleanup is selected but Builder.io is not connected. Sign in to Builder.io (free tier available) in Settings, or change the provider preference.",
        ),
      };
    }
    try {
      const cleaned = await withRequestContext(() =>
        cleanupWithBuilder({
          text: original,
          instructions,
          clientAbortSignal,
          model:
            providerPref === "builder-gemini"
              ? BUILDER_GEMINI_TRANSCRIPTION_MODEL
              : undefined,
        }),
      );
      return { text: finalizeText(cleaned || original) };
    } catch (err) {
      setResponseStatus(event, 502);
      return {
        error: gatewayLaneUnavailableMessage(
          `Builder.io cleanup failed: ${(err as Error)?.message ?? String(err)}`,
        ),
      };
    }
  }

  if (providerPref === "gemini") {
    const geminiKey = await resolveApiKey(GEMINI_API_KEY);
    if (!geminiKey) {
      setResponseStatus(event, 400);
      return {
        error:
          "Gemini cleanup is selected but no Gemini API key (GOOGLE_GENERATIVE_AI_API_KEY) is configured.",
      };
    }
    try {
      const cleaned = await cleanupWithGemini({
        text: original,
        apiKey: geminiKey,
        instructions,
        clientAbortSignal,
      });
      return { text: finalizeText(cleaned || original) };
    } catch (err) {
      setResponseStatus(event, 502);
      return {
        error: `Gemini cleanup failed: ${(err as Error)?.message ?? String(err)}`,
      };
    }
  }

  if (providerPref === "openai" || providerPref === "groq") {
    const keyName =
      providerPref === "openai" ? "OPENAI_API_KEY" : "GROQ_API_KEY";
    const apiKey = await resolveApiKey(keyName);
    if (!apiKey) {
      setResponseStatus(event, 400);
      return {
        error: `${providerPref} cleanup is selected but ${keyName} is not configured.`,
      };
    }
    try {
      const cleaned = await cleanupWithChatProvider({
        provider: providerPref,
        text: original,
        apiKey,
        instructions,
        clientAbortSignal,
      });
      return { text: finalizeText(cleaned || original) };
    } catch (err) {
      setResponseStatus(event, 502);
      return {
        error: `${providerPref} cleanup failed: ${(err as Error)?.message ?? String(err)}`,
      };
    }
  }

  if (await hasBuilderCredential()) {
    try {
      const cleaned = await withRequestContext(() =>
        cleanupWithBuilder({ text: original, instructions, clientAbortSignal }),
      );
      if (cleaned) return { text: finalizeText(cleaned) };
    } catch {
      // Fall through to BYOK providers, then raw text.
    }
  }

  const openaiKey = await resolveApiKey("OPENAI_API_KEY");
  if (openaiKey) {
    try {
      const cleaned = await cleanupWithChatProvider({
        provider: "openai",
        text: original,
        apiKey: openaiKey,
        instructions,
        clientAbortSignal,
      });
      if (cleaned) return { text: finalizeText(cleaned) };
    } catch {
      // Fall through.
    }
  }

  const geminiKey = await resolveApiKey(GEMINI_API_KEY);
  if (geminiKey) {
    try {
      const cleaned = await cleanupWithGemini({
        text: original,
        apiKey: geminiKey,
        instructions,
        clientAbortSignal,
      });
      if (cleaned) return { text: finalizeText(cleaned) };
    } catch {
      // Fall through.
    }
  }

  const groqKey = await resolveApiKey("GROQ_API_KEY");
  if (groqKey) {
    try {
      const cleaned = await cleanupWithChatProvider({
        provider: "groq",
        text: original,
        apiKey: groqKey,
        instructions,
        clientAbortSignal,
      });
      if (cleaned) return { text: finalizeText(cleaned) };
    } catch {
      // Fall through.
    }
  }

  return { text: finalizeText(original) };
}

async function cleanupWithBuilder({
  text,
  instructions,
  clientAbortSignal,
  model,
}: {
  text: string;
  instructions?: string;
  clientAbortSignal?: AbortSignal;
  model?: string;
}): Promise<string> {
  const engine = createBuilderEngine();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8_000);
  let streamedText = "";
  let finalText = "";
  let terminalError: string | undefined;
  try {
    for await (const event of engine.stream({
      model: model ?? BUILDER_CLEANUP_MODEL,
      systemPrompt: buildCleanupSystemPrompt(instructions),
      messages: [
        {
          role: "user",
          content: [{ type: "text", text: buildCleanupUserPrompt(text) }],
        },
      ],
      tools: [],
      abortSignal: withClientAbort(controller.signal, clientAbortSignal),
      maxOutputTokens: Math.min(4096, Math.max(512, text.length * 2)),
      temperature: 0,
    })) {
      if (event.type === "text-delta") streamedText += event.text;
      if (event.type === "assistant-content") {
        finalText = event.parts
          .filter((part) => part.type === "text")
          .map((part) => part.text)
          .join("")
          .trim();
      }
      if (event.type === "stop" && event.reason === "error") {
        terminalError = event.error ?? "Builder gateway returned an error";
      }
    }
  } finally {
    clearTimeout(timeout);
  }
  if (terminalError) throw new Error(terminalError);
  return stripTranscriptEnvelope(finalText || streamedText);
}

async function cleanupWithGemini({
  text,
  apiKey,
  instructions,
  clientAbortSignal,
}: {
  text: string;
  apiKey: string;
  instructions?: string;
  clientAbortSignal?: AbortSignal;
}): Promise<string> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8_000);
  try {
    const res = await fetch(GEMINI_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: buildCleanupSystemPrompt(instructions) },
              { text: buildCleanupUserPrompt(text) },
            ],
          },
        ],
        generationConfig: { temperature: 0 },
      }),
      signal: withClientAbort(controller.signal, clientAbortSignal),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new Error(`Gemini ${res.status}: ${body.slice(0, 300)}`);
    }
    const data = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    const cleaned = data.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? "")
      .join("")
      .trim();
    return stripTranscriptEnvelope(cleaned ?? "");
  } finally {
    clearTimeout(timeout);
  }
}

async function cleanupWithChatProvider({
  provider,
  text,
  apiKey,
  instructions,
  clientAbortSignal,
}: {
  provider: "openai" | "groq";
  text: string;
  apiKey: string;
  instructions?: string;
  clientAbortSignal?: AbortSignal;
}): Promise<string> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8_000);
  const endpoint = provider === "openai" ? OPENAI_CHAT_URL : GROQ_CHAT_URL;
  const model =
    provider === "openai" ? OPENAI_CLEANUP_MODEL : GROQ_CLEANUP_MODEL;
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: buildCleanupSystemPrompt(instructions) },
          { role: "user", content: buildCleanupUserPrompt(text) },
        ],
        ...(provider === "openai"
          ? { reasoning_effort: "none" }
          : { temperature: 0, reasoning_effort: "low" }),
      }),
      signal: withClientAbort(controller.signal, clientAbortSignal),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new Error(`${provider} ${res.status}: ${body.slice(0, 300)}`);
    }
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    return stripTranscriptEnvelope(
      data.choices?.[0]?.message?.content?.trim() ?? "",
    );
  } finally {
    clearTimeout(timeout);
  }
}

export const LOCAL_TRANSCRIBE_URL_ENV = "AGENT_NATIVE_LOCAL_TRANSCRIBE_URL";
const LOCAL_TRANSCRIBE_TIMEOUT_MS = 120_000;

/**
 * The configured local speech-engine base URL, or null when unset or not a
 * loopback address. Loopback-only so recorded audio cannot be sent to a remote
 * host by configuration alone. Shared with the native track as the hosted-side
 * contract: the engine serves `POST {baseUrl}/transcribe`.
 */
export function localTranscribeBaseUrl(): string | null {
  const value = process.env[LOCAL_TRANSCRIBE_URL_ENV]?.trim();
  if (!value) return null;
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    // coercion-ok: a malformed URL is not a loopback engine, per the contract above.
    return null;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (host !== "localhost" && host !== "127.0.0.1" && host !== "::1") {
    return null;
  }
  return `${parsed.origin}${parsed.pathname.replace(/\/+$/, "")}`;
}

/**
 * Forward audio to a local speech engine that follows the loopback contract:
 * `POST {baseUrl}/transcribe` with multipart `audio` (+ optional `language`,
 * `instructions`) returning `{ text }`. The engine is not an LLM, so this
 * bypasses agent chat; the optional cleanup pass stays in the provider chain.
 */
async function transcribeWithLocalLoopback({
  baseUrl,
  audioBytes,
  mime,
  language,
  instructions,
  clientAbortSignal,
}: {
  baseUrl: string;
  audioBytes: Uint8Array;
  mime: string;
  language?: string | undefined;
  instructions?: string | undefined;
  clientAbortSignal?: AbortSignal | undefined;
}): Promise<string> {
  const form = new FormData();
  form.append(
    "audio",
    new Blob([audioBytes as BlobPart], { type: mime }),
    `composer-voice.${pickExtension(mime)}`,
  );
  if (language) form.append("language", language);
  if (instructions) form.append("instructions", instructions);
  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    LOCAL_TRANSCRIBE_TIMEOUT_MS,
  );
  try {
    const res = await fetch(`${baseUrl}/transcribe`, {
      method: "POST",
      body: form,
      signal: withClientAbort(controller.signal, clientAbortSignal),
    });
    if (!res.ok) {
      // coercion-ok: the body is diagnostic detail; the status is still thrown.
      const detail = await res.text().catch(() => "");
      throw new Error(
        `local engine responded ${res.status}: ${detail.slice(0, 200)}`,
      );
    }
    const data = (await res.json()) as { text?: string };
    return (data.text ?? "").trim();
  } finally {
    clearTimeout(timeout);
  }
}

function pickExtension(mime: string): string {
  const lower = mime.toLowerCase();
  if (lower.includes("mp4") || lower.includes("m4a")) return "mp4";
  if (lower.includes("mpeg") || lower.includes("mp3")) return "mp3";
  if (lower.includes("ogg")) return "ogg";
  if (lower.includes("wav")) return "wav";
  return "webm";
}

function sanitizeInstructions(value: string): string | undefined {
  const trimmed = value.replace(/\0/g, "").trim();
  if (!trimmed) return undefined;
  return trimmed.slice(0, 3000);
}

function sanitizeTranscriptText(value: string): string | undefined {
  const trimmed = value.replace(/\0/g, "").trim();
  if (!trimmed) return undefined;
  if (trimmed.length <= MAX_TRANSCRIPT_CHARS) return trimmed;
  console.warn(
    `[transcribe-voice] transcript truncated: ${trimmed.length} chars exceeds ${MAX_TRANSCRIPT_CHARS} cap`,
  );
  const marker = "\n[... transcript truncated ...]\n";
  const keepChars = MAX_TRANSCRIPT_CHARS - marker.length;
  const headChars = Math.floor((keepChars * 2) / 3);
  const tailChars = keepChars - headChars;
  return (
    trimmed.slice(0, headChars) +
    marker +
    trimmed.slice(trimmed.length - tailChars)
  );
}

function buildCleanupSystemPrompt(instructions?: string): string {
  const custom = instructions
    ? `\n\nUser's custom cleanup instructions:\n${instructions}`
    : "";
  return `You clean up live speech-recognition transcripts before paste.

Rules:
- Preserve the speaker's meaning and voice.
- Fix obvious recognition mistakes, punctuation, capitalization, spacing, and casing.
- Remove false starts and filler only when they are clearly not intentional.
- Do not add facts, explanations, headings, bullets, quotes, or markdown.
- Output only the cleaned transcript text.${custom}`;
}

function buildCleanupUserPrompt(text: string): string {
  return `Clean up this transcript and return only the final text:\n\n<transcript>\n${text}\n</transcript>`;
}

function stripTranscriptEnvelope(value: string): string {
  return value
    .trim()
    .replace(/^```(?:text)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .replace(/^["“](.*)["”]$/s, "$1")
    .trim();
}

function buildGeminiTranscriptionPrompt({
  language,
  instructions,
}: {
  language?: string;
  instructions?: string;
}): string {
  const base = language
    ? `Transcribe the speech in this audio (language: ${language}).`
    : "Transcribe the speech in this audio.";
  const custom = instructions
    ? `\n\nAdditional user instructions for transcription cleanup:\n${instructions}\n\nApply these only to formatting, casing, punctuation, vocabulary, and cleanup. Do not add content that is not present in the audio.`
    : "";
  return `${base} Output only the transcript text — no preamble, no quotes, no formatting.${custom}`;
}

async function transcribeWithGemini({
  audioBytes,
  mimeType,
  apiKey,
  language,
  instructions,
  clientAbortSignal,
}: {
  audioBytes: Uint8Array;
  mimeType: string;
  apiKey: string;
  language?: string;
  instructions?: string;
  clientAbortSignal?: AbortSignal;
}): Promise<string> {
  const base64 = uint8ArrayToBase64(audioBytes);
  const prompt = buildGeminiTranscriptionPrompt({ language, instructions });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30_000);
  try {
    const res = await fetch(GEMINI_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: prompt },
              {
                inlineData: {
                  mimeType: normalizeAudioMimeForGemini(mimeType),
                  data: base64,
                },
              },
            ],
          },
        ],
        generationConfig: { temperature: 0 },
      }),
      signal: withClientAbort(controller.signal, clientAbortSignal),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new Error(`Gemini ${res.status}: ${body.slice(0, 300)}`);
    }
    const data = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    const text = data.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? "")
      .join("")
      .trim();
    return text ?? "";
  } finally {
    clearTimeout(timeout);
  }
}

function normalizeAudioMimeForGemini(mime: string): string {
  const lower = mime.toLowerCase().split(";")[0].trim();
  if (!lower) return "audio/webm";
  return lower;
}

function uint8ArrayToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(bytes).toString("base64");
  }
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(
      ...bytes.subarray(i, Math.min(i + chunk, bytes.length)),
    );
  }
  return btoa(binary);
}
