import { describe, expect, it, vi } from "vitest";

import {
  GATEWAY_UNAVAILABLE_VISITOR_MESSAGE,
  LLM_MISSING_CREDENTIALS_MESSAGE,
} from "../agent/engine/credential-errors.js";
import { CREDENTIAL_ERROR_CODES } from "../agent/engine/credential-state.js";
import {
  RUN_FAILED_MESSAGE,
  RUN_INTERRUPTED_MESSAGE,
  RUN_SIGNED_OUT_MESSAGE,
  RUN_UNVERIFIED_MESSAGE,
} from "./chat/run-outcome.js";
import {
  BUILDER_SPACE_SETTINGS_URL,
  CHAT_CAPABILITY_UNAVAILABLE_MESSAGE,
  CHAT_CAPABILITY_UNSUPPORTED_MESSAGE,
  CREDENTIAL_STORE_LOOKUP_FAILED_MESSAGE,
  NEW_CHAT_ACTION_HREF,
  PROVIDER_CREDENTIAL_REJECTED_MESSAGE,
  SERVER_AUTHORED_CREDENTIAL_CODES,
  formatChatErrorText,
  isProviderAuthenticationError,
  localizeKnownChatErrorText,
  normalizeChatError,
} from "./error-format.js";

function interpolate(
  key: string,
  options: Record<string, unknown> = {},
): string {
  const messages: Record<string, string> = {
    "agentChat.errorMessages.writeOutcomeUnknown":
      "Ich habe die Aktion angehalten. Prüfe vor einem erneuten Versuch, welche Änderungen gespeichert wurden.",
    "agentChat.errorMessages.builderAuthentication":
      "Builder hat die verbundenen Anmeldedaten abgelehnt.",
    "agentChat.errorMessages.providerAuthentication":
      "Der Modellanbieter hat den gespeicherten API-Schlüssel abgelehnt.",
    "agentChat.errorMessages.errorPrefix": "Fehler: {{message}}",
    "agentChat.errorMessages.creditsLimitReached":
      "Du hast dein KI-Credit-Limit erreicht.",
    "agentChat.errorMessages.openBuilderSpaceSettings":
      "Builder-Space-Einstellungen öffnen",
    "agentChat.errorMessages.startNewChat": "Neuen Chat starten",
    "agentChat.errorMessages.addCreditsInBuilder":
      "Credits bei Builder hinzufügen",
    "agentChat.errorMessages.credentialStoreLookupFailed":
      "Gespeicherte Verbindungen konnten nicht gelesen werden. Stelle die Verbindung neu her, wenn das Problem weiterhin besteht.",
  };
  return (messages[key] ?? String(options.defaultValue ?? key)).replace(
    /{{\s*(\w+)\s*}}/g,
    (_, name: string) => String(options[name] ?? ""),
  );
}

describe("formatChatErrorText", () => {
  it.each([
    "Daily credit limit reached. It resets at 2026-12-16T00:00:00.000Z.",
    "This workspace's monthly credit limit is reached. It resets at 2027-01-01T00:00:00.000Z.",
  ])(
    "shows the Studio limit text, not the provider rate-limit text",
    (message) => {
      for (const code of [
        "rate_limited",
        "http_429",
        "an_studio_limit_reached",
      ]) {
        expect(normalizeChatError(message, code).message).toBe(message);
      }
    },
  );

  it.each(["call_app_action", "save-deck", "update-record"])(
    "keeps uncertain-write warnings readable for %s without losing diagnostics",
    (tool) => {
      const raw = `I stopped before running ${tool} again. An earlier attempt may have already saved changes and I could not confirm the result. Check what was saved, then reply "continue" and I will verify it before doing anything else.`;
      const message =
        "I stopped before running a write action again because an earlier attempt may have already saved changes and I could not confirm the result. Check what was saved before retrying.";
      expect(normalizeChatError(raw, "write_tool_outcome_unknown")).toEqual({
        message,
        details: raw,
      });
      expect(
        formatChatErrorText(raw, undefined, "write_tool_outcome_unknown"),
      ).toBe(`Error: ${message}`);
      expect(normalizeChatError(raw, "unrecognized_error").message).toBe(raw);
      expect(localizeKnownChatErrorText(`Error: ${message}`, interpolate)).toBe(
        "Fehler: Ich habe die Aktion angehalten. Prüfe vor einem erneuten Versuch, welche Änderungen gespeichert wurden.",
      );
    },
  );

  const agentNativeUpgradeUrl =
    "https://builder.io/account/subscription?signupSource=agent-native&agentNativeConnectSource=gateway_quota_upgrade&agentNativeFlow=connect_llm&framework=agent-native&utm_source=agent-native&utm_medium=product&utm_campaign=onboarding&utm_content=gateway_quota_upgrade";

  it("adds a Builder space settings CTA for disabled gateway errors", () => {
    expect(
      formatChatErrorText(
        "This space has not enabled the LLM gateway. A space admin can enable it in Account settings.",
        undefined,
        "gateway_not_enabled",
      ),
    ).toBe(
      `Error: This space has not enabled the LLM gateway. A space admin can enable it in Account settings.\n\n[Open Builder space settings](${BUILDER_SPACE_SETTINGS_URL})`,
    );
  });

  it("adds the settings CTA when the code is missing but the message matches", () => {
    expect(
      formatChatErrorText(
        "This space has not enabled the LLM gateway. A space admin can enable it in Account settings.",
      ),
    ).toContain(`[Open Builder space settings](${BUILDER_SPACE_SETTINGS_URL})`);
  });

  it("offers no credits or upgrade link where commercial surfaces are hidden", () => {
    vi.stubGlobal("__AGENT_NATIVE_APP_CONFIG__", {
      billing: { commercialSurfaces: "hide" },
    });
    try {
      for (const [message, code] of [
        ["Monthly credits limit reached.", "credits-limit-monthly"],
        ["Something failed upstream.", undefined],
      ] as const) {
        const text = formatChatErrorText(message, agentNativeUpgradeUrl, code);
        expect(text).not.toContain(agentNativeUpgradeUrl);
        expect(text).not.toMatch(/Add credits/i);
      }
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("shows quota copy and an upgrade CTA without error language", () => {
    const text = formatChatErrorText(
      "Monthly credits limit reached.",
      agentNativeUpgradeUrl,
      "credits-limit-monthly",
    );

    expect(text).toBe(
      `You've reached your AI credits limit.\n\n[Add credits in Builder](${agentNativeUpgradeUrl})`,
    );
    expect(text).not.toMatch(/error|!/i);
  });

  it("treats a bare HTTP 402 as a credit limit", () => {
    expect(
      formatChatErrorText(
        "Payment Required",
        agentNativeUpgradeUrl,
        "http_402",
      ),
    ).toBe(
      `You've reached your AI credits limit.\n\n[Add credits in Builder](${agentNativeUpgradeUrl})`,
    );
  });

  it("adds a Start-new-chat CTA for no-detail builder gateway errors", () => {
    const text = formatChatErrorText(
      "Gateway error (no detail)",
      undefined,
      "builder_gateway_error",
    );
    expect(text).toContain(`[Start new chat](${NEW_CHAT_ACTION_HREF})`);
    expect(text).toMatch(/^Error: /);
    expect(text).not.toContain("[Add credits in Builder]");
  });

  it("adds a Start-new-chat CTA for context_length_exceeded errors", () => {
    const text = formatChatErrorText(
      "Conversation has grown too long. The agent tried to recover automatically but the context is still too large. You can continue in a new chat, or ask the agent to summarize the conversation and continue.",
      undefined,
      "context_length_exceeded",
    );
    expect(text).toContain(`[Start new chat](${NEW_CHAT_ACTION_HREF})`);
    expect(text).toMatch(/^Error: /);
    expect(text).not.toContain("[Add credits in Builder]");
  });

  it("adds a Start-new-chat CTA for input_too_long errors", () => {
    const text = formatChatErrorText(
      "Input is too long.",
      undefined,
      "input_too_long",
    );
    expect(text).toContain(`[Start new chat](${NEW_CHAT_ACTION_HREF})`);
  });

  it("normalizes no-detail gateway errors without exposing a raw event", () => {
    const normalized = normalizeChatError("Gateway error (no detail)");
    expect(normalized.details).toBe("Gateway error (no detail)");
    expect(normalized.message).not.toMatch(/recover automatically/i);
    expect(normalized.message).not.toMatch(/another model/i);
    expect(normalized.message).toMatch(/gateway/i);
    expect(normalized.message).toMatch(/new chat|retry|wait/i);
  });

  it("redacts legacy raw gateway events from persisted error details", () => {
    const legacyError =
      'Gateway error (no detail; raw event: {"type":"stop","reason":"error","requestId":"req_example"})';

    for (const errorCode of [undefined, "invalid_request"]) {
      const normalized = normalizeChatError(legacyError, errorCode);

      expect(normalized.details).toBe("Gateway error (no detail)");
      expect(normalized.message).not.toContain("req_example");
    }
  });

  it("uses malformed-request guidance for no-detail invalid_request errors", () => {
    const normalized = normalizeChatError(
      "Gateway error (no detail)",
      "invalid_request",
    );

    expect(normalized.message).toMatch(/rejected this request as malformed/i);
    expect(normalized.message).toMatch(/was not retried/i);
  });

  it("explains a request the model did not read and keeps the gateway text as details", () => {
    const raw =
      'Model "gpt-test" did not read the request (the provider reported no input tokens). Retrying the same request will not help; reduce the request size, for example the number or size of tool definitions.';
    const normalized = normalizeChatError(raw, "request_not_read");

    expect(normalized.message).toBe(
      "The model could not read this request because it was too large or complex, for example too many tools, so it was not retried. Start a new chat or pick a different model.",
    );
    expect(normalized.details).toBe(raw);
  });

  it("normalizes provider rate limits without exposing raw status-only text", () => {
    const normalized = normalizeChatError(
      "429 status code (no body)",
      "provider_rate_limited",
    );
    expect(normalized.message).toBe(
      "The model provider is rate-limiting this chat right now. Wait a moment, then retry.",
    );
    expect(normalized.details).toBe("429 status code (no body)");
    expect(normalized.message).not.toContain("no body");
  });

  it.each([
    [
      "rate_limit_exceeded",
      "Daily gateway request cap reached (cap: 5000). Please try again tomorrow.",
    ],
    [
      "too_many_concurrent_requests",
      "Too many concurrent gateway requests for this organization (cap: 500).",
    ],
  ])(
    "shows the gateway's own %s limit message instead of the provider copy",
    (code, message) => {
      const normalized = normalizeChatError(message, code);
      expect(normalized.message).toBe(message);
      expect(normalized.message).not.toContain("model provider");
    },
  );

  it.each([
    "http_413",
    "rate_limit_exceeded",
    "invalid_request",
    "invalid_request_error",
  ])(
    "keeps the provider's token budget in the visible error for %s",
    (code) => {
      const message =
        "Request too large on tokens per minute (TPM): Limit 8000, Requested 8700.";
      expect(normalizeChatError(message, code).message).toBe(message);
    },
  );

  it.each([
    ["", undefined],
    ["529 ", undefined],
    ["Error: 529 ", "http_529"],
    ["HTTP 529 ", "runtime_error"],
  ])(
    "normalizes overloaded provider JSON with prefix %j and code %j without exposing raw details in the message",
    (prefix, code) => {
      const raw =
        prefix +
        '{"type":"error","error":{"type":"overloaded_error","message":"Overloaded"},"request_id":"req_example"}';
      const normalized = normalizeChatError(raw, code);

      expect(normalized.message).toBe(
        "The model provider is overloaded right now. Wait a moment, then retry.",
      );
      expect(normalized.details).toBe(raw);
      expect(normalized.message).not.toContain("request_id");
      expect(normalized.message).not.toContain("overloaded_error");
      expect(formatChatErrorText(raw, undefined, code)).toBe(
        "Error: The model provider is overloaded right now. Wait a moment, then retry.",
      );
    },
  );

  it.each(["api_error", "internal_server_error"])(
    "shows a readable message for a %s provider payload",
    (type) => {
      const raw = JSON.stringify({
        type: "error",
        error: { type, message: "Internal server error" },
        request_id: "req_example",
      });
      expect(normalizeChatError(raw)).toEqual({
        message: "Internal server error",
        details: raw,
      });
      expect(formatChatErrorText(raw, undefined, type)).toBe(
        "Error: Internal server error",
      );
    },
  );

  it("normalizes a bare-403 transient rejection instead of the credential-rejected copy", () => {
    const normalized = normalizeChatError(
      "The AI provider temporarily refused this request (HTTP 403 with no reason). Retrying.",
      "provider_transient_rejection",
    );
    expect(normalized.message).toBe(
      "The AI provider temporarily refused this request. This usually clears within a minute — retry.",
    );
    expect(normalized.message).not.toMatch(/rejected the credential/i);
    expect(normalized.message).not.toContain("403");
  });

  it("formats provider rate limits as a plain retryable user message", () => {
    expect(
      formatChatErrorText(
        "429 status code (no body)",
        undefined,
        "provider_rate_limited",
      ),
    ).toBe(
      "Error: The model provider is rate-limiting this chat right now. Wait a moment, then retry.",
    );
  });

  it("normalizes the gateway's email-verification block into something actionable", () => {
    const raw =
      "At least one user in this space must verify their email before using AI.";
    const normalized = normalizeChatError(raw, "email_verification_required");

    expect(normalized.message).toBe(
      "AI is paused because no one in the connected Builder space has a verified email. Verify one in Builder, then retry. It can take a few minutes to update.",
    );
    expect(normalized.details).toBe(raw);
  });

  describe("a message the server already chose for a visitor", () => {
    const ownerCodes = [
      "builder_auth_error",
      "builder_oauth_lookup_failed",
      "builder_model_unauthorized",
      "email_verification_required",
      "provider_config_error",
      "rate_limit_exceeded",
      "gateway_not_enabled",
      "too_many_concurrent_requests",
      "http_403",
      "invalid_request",
      "builder_gateway_stream_ended",
      "missing_credentials",
    ];

    for (const errorCode of ownerCodes) {
      it(`survives ${errorCode} unchanged`, () => {
        const normalized = normalizeChatError(
          GATEWAY_UNAVAILABLE_VISITOR_MESSAGE,
          errorCode,
        );
        expect(normalized).toStrictEqual({
          message: GATEWAY_UNAVAILABLE_VISITOR_MESSAGE,
        });
        expect(
          formatChatErrorText(
            GATEWAY_UNAVAILABLE_VISITOR_MESSAGE,
            undefined,
            errorCode,
          ),
        ).toBe(`Error: ${GATEWAY_UNAVAILABLE_VISITOR_MESSAGE}`);
      });
    }

    it("shows the safe quota recovery for a visitor", () => {
      expect(
        normalizeChatError(
          GATEWAY_UNAVAILABLE_VISITOR_MESSAGE,
          "credits-limit-monthly",
        ),
      ).toEqual({ message: "You've reached your AI credits limit." });
      expect(
        formatChatErrorText(
          GATEWAY_UNAVAILABLE_VISITOR_MESSAGE,
          agentNativeUpgradeUrl,
          "credits-limit-monthly",
        ),
      ).toBe(
        `You've reached your AI credits limit.\n\n[Add credits in Builder](${agentNativeUpgradeUrl})`,
      );
    });

    it("still maps the same codes for an owner-facing message", () => {
      expect(
        normalizeChatError("Invalid token", "builder_auth_error").message,
      ).toBe(
        "Builder rejected the connected credentials. Sign in to Builder.io again (free tier available) in Settings, then retry.",
      );
      expect(
        normalizeChatError(
          "Builder credential lookup failed.",
          "builder_oauth_lookup_failed",
        ).message,
      ).toBe(
        "Builder rejected the connected credentials. Sign in to Builder.io again (free tier available) in Settings, then retry.",
      );
      expect(
        formatChatErrorText(
          "This space has not enabled the LLM gateway.",
          undefined,
          "gateway_not_enabled",
        ),
      ).toContain(BUILDER_SPACE_SETTINGS_URL);
    });
  });

  it("normalizes provider API key authentication failures", () => {
    const raw =
      '401 {"type":"error","error":{"type":"authentication_error","message":"invalid x-api-key"},"request_id":"req_example"}';
    const normalized = normalizeChatError(raw, "authentication_error");

    expect(normalized.message).toBe(
      "The provider rejected the credential used for this request; it is skipped on the next attempt. Retry, or update your provider key if it keeps failing.",
    );
    expect(normalized.details).toBe(raw);
    expect(formatChatErrorText(raw, undefined, "authentication_error")).toBe(
      "Error: The provider rejected the credential used for this request; it is skipped on the next attempt. Retry, or update your provider key if it keeps failing.",
    );
  });

  it("normalizes bare provider 401 failures without exposing no-body status text", () => {
    const normalized = normalizeChatError("401 status code (no body)");

    expect(normalized.message).toBe(
      "The provider rejected the credential used for this request; it is skipped on the next attempt. Retry, or update your provider key if it keeps failing.",
    );
    expect(normalized.details).toBe("401 status code (no body)");
    expect(normalized.message).not.toContain("no body");
    expect(formatChatErrorText("401 status code (no body)")).toBe(
      "Error: The provider rejected the credential used for this request; it is skipped on the next attempt. Retry, or update your provider key if it keeps failing.",
    );
  });

  it("normalizes bare provider 403 failures without exposing no-body status text", () => {
    const normalized = normalizeChatError("403 status code (no body)");

    expect(normalized.message).toBe(
      "The provider rejected the credential used for this request; it is skipped on the next attempt. Retry, or update your provider key if it keeps failing.",
    );
    expect(normalized.details).toBe("403 status code (no body)");
    expect(normalized.message).not.toContain("no body");
    expect(formatChatErrorText("403 status code (no body)")).toBe(
      "Error: The provider rejected the credential used for this request; it is skipped on the next attempt. Retry, or update your provider key if it keeps failing.",
    );
  });

  it("normalizes structured provider 403 failures", () => {
    const normalized = normalizeChatError("Forbidden", "http_403");

    expect(normalized.message).toBe(
      "The provider rejected the credential used for this request; it is skipped on the next attempt. Retry, or update your provider key if it keeps failing.",
    );
    expect(normalized.details).toBe("Forbidden");
    expect(formatChatErrorText("Forbidden", undefined, "http_403")).toBe(
      "Error: The provider rejected the credential used for this request; it is skipped on the next attempt. Retry, or update your provider key if it keeps failing.",
    );
  });

  it("normalizes provider 403 codes parsed from JSON payloads", () => {
    const raw = '{"error":{"type":"http_403","message":"Forbidden"}}';
    const normalized = normalizeChatError(raw);

    expect(normalized.message).toBe(
      "The provider rejected the credential used for this request; it is skipped on the next attempt. Retry, or update your provider key if it keeps failing.",
    );
    expect(normalized.details).toBe(raw);
  });

  it("normalizes the stored credential failure marker without an error code", () => {
    expect(
      normalizeChatError("The model provider rejected the saved API key."),
    ).toMatchObject({
      message:
        "The provider rejected the credential used for this request; it is skipped on the next attempt. Retry, or update your provider key if it keeps failing.",
    });
  });

  it("normalizes provider network failures into an actionable retry message", () => {
    const normalized = normalizeChatError(
      "provider_network_error",
      "provider_network_error",
    );

    expect(normalized.message).toBe(
      "The model provider could not be reached. Check your connection and retry.",
    );
    expect(normalized.details).toBe("provider_network_error");
  });

  it("normalizes generic connection failures into an actionable retry message", () => {
    const normalized = normalizeChatError(
      "connection_error",
      "connection_error",
    );

    expect(normalized.message).toBe(
      "The agent connection was interrupted. Check your connection and retry.",
    );
    expect(normalized.details).toBe("connection_error");
  });
});

describe("Builder gateway internal-error envelope", () => {
  const raw =
    "Sorry, we ran into an issue processing your request. " +
    "ERROR ID: bebaeb5da13441539790834b63ff955a";

  it("replaces the apology with what actually broke and keeps the id", () => {
    const normalized = normalizeChatError(
      raw,
      "builder_gateway_internal_error",
    );
    expect(normalized.message).not.toContain("ERROR ID");
    expect(normalized.message).toContain("model gateway");
    expect(normalized.details).toBe(raw);
  });

  it("has localizable copy", () => {
    const normalized = normalizeChatError(
      raw,
      "builder_gateway_internal_error",
    );
    expect(
      localizeKnownChatErrorText(normalized.message, (key, options) =>
        key === "agentChat.errorMessages.gatewayInternalError"
          ? "Interner Gateway-Fehler."
          : String(options?.defaultValue ?? key),
      ),
    ).toBe("Interner Gateway-Fehler.");
  });

  it("leaves a visitor-rewritten message alone", () => {
    expect(
      normalizeChatError(
        GATEWAY_UNAVAILABLE_VISITOR_MESSAGE,
        "builder_gateway_internal_error",
      ),
    ).toEqual({ message: GATEWAY_UNAVAILABLE_VISITOR_MESSAGE });
  });

  it("recognizes the envelope when the gateway sends no specific error code", () => {
    const reported =
      "Sorry, this was caused by an internal error. " +
      "ERROR ID: 64e08217e3f547c1a20311ef7cfecacf";
    const normalized = normalizeChatError(reported, "builder_gateway_error");

    expect(normalized.message).not.toContain("ERROR ID");
    expect(normalized.message).toContain("model gateway");
    expect(normalized.details).toBe(reported);
  });

  it("does not claim a gateway internal error for unrelated prose", () => {
    const normalized = normalizeChatError(
      "Sorry, this was caused by an internal error.",
      "invalid_request",
    );

    expect(normalized.message).not.toContain("model gateway");
  });
});

describe("malformed provider request", () => {
  it.each(["invalid_request", "invalid_request_error"])(
    "shows request rejection for %s even with a generic gateway envelope",
    (code) => {
      const raw =
        "Sorry, this was caused by an internal error. " +
        "ERROR ID: 64e08217e3f547c1a20311ef7cfecacf";
      const normalized = normalizeChatError(raw, code);

      expect(normalized.message).toMatch(/rejected this request as malformed/i);
      expect(normalized.message).not.toContain("ERROR ID");
      expect(normalized.details).toBe(raw);
    },
  );

  it("gives a typed attachment rejection format, size, and URL guidance", () => {
    const normalized = normalizeChatError(
      "Invalid 'input[0].content[1].image_url': image size exceeds limit.",
      "invalid_attachment",
    );

    expect(normalized.message).toBe(
      "The model provider couldn't read this attachment. For images, use a smaller PNG, JPEG, GIF, or WebP; for documents, use a supported format or paste the relevant text. If it's a URL, make sure it's publicly accessible and hasn't expired, then attach it again.",
    );
    expect(normalized.details).toContain("image_url");
    expect(normalized.message).not.toMatch(/retry/i);
    expect(
      formatChatErrorText("provider detail", undefined, "invalid_attachment"),
    ).toBe(`Error: ${normalized.message}`);
  });

  it.each([
    ["http_400", "Image generation is not supported for this model."],
    ["http_413", "The file is too large for this request."],
  ])("keeps generic %s errors outside attachment guidance", (code, raw) => {
    expect(normalizeChatError(raw, code).message).toBe(raw);
  });

  it("names the attachment when a file part is rejected", () => {
    const raw =
      "Invalid 'input[0].content[1].file_url': string too long. " +
      "Expected a string with maximum length 1048576, but got a string with length 3145728 instead.";
    const normalized = normalizeChatError(raw, "invalid_request");

    expect(normalized.message).not.toBe(raw);
    expect(normalized.message.toLowerCase()).toContain("attached file");
    expect(normalized.details).toBe(raw);
  });

  it("names the attachment when a media type is rejected", () => {
    const raw =
      "Invalid MIME type. Expected one of application/pdf, but got application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    const normalized = normalizeChatError(raw, "invalid_request_error");

    expect(normalized.message.toLowerCase()).toContain("attached file");
    expect(normalized.details).toBe(raw);
  });

  it("falls back to a generic malformed-request line without an attachment hint", () => {
    const raw = "messages: final assistant content cannot end with whitespace";
    const normalized = normalizeChatError(raw, "invalid_request");

    expect(normalized.message).not.toBe(raw);
    expect(normalized.message.toLowerCase()).not.toContain("attached file");
    expect(normalized.message.toLowerCase()).toContain("rejected");
    expect(normalized.details).toBe(raw);
  });

  it("keeps the visitor-rewritten message opaque", () => {
    expect(
      normalizeChatError(
        GATEWAY_UNAVAILABLE_VISITOR_MESSAGE,
        "invalid_request",
      ),
    ).toEqual({ message: GATEWAY_UNAVAILABLE_VISITOR_MESSAGE });
  });

  it("leaves a context-overflow invalid_request to the overflow lane", () => {
    const raw = "prompt is too long: 250000 tokens > 200000 maximum";
    const normalized = normalizeChatError(raw, "invalid_request_error");

    expect(normalized.message).toBe(raw);
  });
});

describe("localizeKnownChatErrorText", () => {
  it("localizes the normalized Builder authentication recovery message", () => {
    const normalized = normalizeChatError(
      "Builder rejected this request.",
      "builder_auth_error",
    );

    expect(localizeKnownChatErrorText(normalized.message, interpolate)).toBe(
      "Builder hat die verbundenen Anmeldedaten abgelehnt.",
    );
  });

  it("localizes Core-owned errors and their markdown actions", () => {
    expect(
      localizeKnownChatErrorText(
        "Error: The model provider rejected the saved API key. Update the key in Settings → Integrations → API keys, then retry.\n\n[Start new chat](agent-native:new-chat)",
        interpolate,
      ),
    ).toBe(
      "Fehler: Der Modellanbieter hat den gespeicherten API-Schlüssel abgelehnt.\n\n[Neuen Chat starten](agent-native:new-chat)",
    );
  });

  it("localizes a request-size failure", () => {
    expect(
      localizeKnownChatErrorText(
        "Error: This request exceeded the server's size limit (HTTP 413). Start a new chat or remove large attachments or references, then retry.",
        (key, options) =>
          key === "agentChat.errorMessages.requestTooLarge"
            ? "Diese Anfrage ist zu groß."
            : interpolate(key, options),
      ),
    ).toBe("Fehler: Diese Anfrage ist zu groß.");
  });

  it("localizes an unavailable capability message", () => {
    expect(
      localizeKnownChatErrorText(
        `Error: ${CHAT_CAPABILITY_UNAVAILABLE_MESSAGE}`,
        (key, options) =>
          key === "agentChat.errorMessages.capabilityUnavailable"
            ? "No fue posible enviar tu mensaje ahora. Inténtalo de nuevo en breve."
            : interpolate(key, options),
      ),
    ).toBe(
      "Fehler: No fue posible enviar tu mensaje ahora. Inténtalo de nuevo en breve.",
    );
  });

  it("localizes an unsupported capability message", () => {
    expect(
      localizeKnownChatErrorText(
        `Error: ${CHAT_CAPABILITY_UNSUPPORTED_MESSAGE}`,
        (key, options) =>
          key === "agentChat.errorMessages.capabilityUnsupported"
            ? "Diese App kann deinen gespeicherten Prompt noch nicht sicher erneut senden. Aktualisiere die App und versuche es erneut."
            : interpolate(key, options),
      ),
    ).toBe(
      "Fehler: Diese App kann deinen gespeicherten Prompt noch nicht sicher erneut senden. Aktualisiere die App und versuche es erneut.",
    );
  });

  it("localizes a typed invalid-attachment failure", () => {
    const normalized = normalizeChatError(
      "provider detail",
      "invalid_attachment",
    );
    const translate = (key: string, options?: Record<string, unknown>) =>
      key === "agentChat.errorMessages.invalidAttachment"
        ? "Bitte verwenden Sie ein kleineres Bild in einem unterstützten Format."
        : interpolate(key, options);

    expect(localizeKnownChatErrorText(normalized.message, translate)).toBe(
      "Bitte verwenden Sie ein kleineres Bild in einem unterstützten Format.",
    );
    expect(
      localizeKnownChatErrorText(
        "Error: The model provider rejected this attachment's format or size. For images, export a smaller PNG, JPEG, GIF, or WebP; for documents, use a supported file format or paste the relevant text, then attach it again.",
        translate,
      ),
    ).toBe(
      "Fehler: Bitte verwenden Sie ein kleineres Bild in einem unterstützten Format.",
    );
  });

  it.each([
    [
      "Open Builder space settings",
      BUILDER_SPACE_SETTINGS_URL,
      "Builder-Space-Einstellungen öffnen",
    ],
    [
      "Add credits in Builder",
      "https://builder.io/upgrade",
      "Credits bei Builder hinzufügen",
    ],
  ])("localizes the %s action label", (label, href, localizedLabel) => {
    expect(
      localizeKnownChatErrorText(
        `Error: The model provider rejected the saved API key. Update the key in Settings → Integrations → API keys, then retry.\n\n[${label}](${href})`,
        interpolate,
      ),
    ).toBe(
      `Fehler: Der Modellanbieter hat den gespeicherten API-Schlüssel abgelehnt.\n\n[${localizedLabel}](${href})`,
    );
  });

  it("localizes a known action when the error body is unknown", () => {
    expect(
      localizeKnownChatErrorText(
        "Error: Monthly credits limit reached.\n\n[Start new chat](agent-native:new-chat)",
        interpolate,
      ),
    ).toBe(
      "Error: Monthly credits limit reached.\n\n[Neuen Chat starten](agent-native:new-chat)",
    );
  });

  it("leaves raw provider details unchanged", () => {
    const raw = "401 status code (no body)";
    expect(localizeKnownChatErrorText(raw, interpolate)).toBe(raw);
  });
});

describe("credential failures map on the typed code", () => {
  const translateKnown = (key: string) => `localized:${key}`;

  it("localizes missing-provider guidance in new and saved chats", () => {
    for (const message of [
      LLM_MISSING_CREDENTIALS_MESSAGE,
      "No LLM provider is connected. Open Settings > Agent > AI providers, then connect Builder.io or add a provider key.",
    ]) {
      expect(localizeKnownChatErrorText(message, translateKnown)).toBe(
        "localized:agentChat.errorMessages.noProviderConnected",
      );
    }
  });

  it("gives every credential code user-facing text the chat card can show", () => {
    const raw = "upstream said something provider-specific";
    for (const code of Object.keys(CREDENTIAL_ERROR_CODES)) {
      const { message } = normalizeChatError(raw, code);
      if (SERVER_AUTHORED_CREDENTIAL_CODES.has(code)) {
        expect(message, code).toBe(raw);
        continue;
      }
      expect(message, code).not.toBe(raw);
      expect(
        localizeKnownChatErrorText(message, translateKnown),
        `${code} must map to localized copy`,
      ).toMatch(/^localized:/);
    }
  });

  it("reads a missing provider from its code, not the English text", () => {
    expect(
      normalizeChatError("ANTHROPIC_API_KEY is not set", "missing_credentials"),
    ).toEqual({
      message: LLM_MISSING_CREDENTIALS_MESSAGE,
      details: "ANTHROPIC_API_KEY is not set",
    });
  });

  it("does not call a hosted agent's rejected credential the model provider's", () => {
    const text = "Hosted agent credentials were rejected (HTTP 401).";
    expect(normalizeChatError(text, "credential_rejected").message).toBe(text);
    expect(isProviderAuthenticationError(text, "credential_rejected")).toBe(
      false,
    );
  });

  it("lets a code override English that looks like a provider rejection", () => {
    expect(
      isProviderAuthenticationError(
        "Missing authentication header",
        "missing_credentials",
      ),
    ).toBe(false);
    expect(isProviderAuthenticationError("anything", "http_401")).toBe(true);
  });

  it("keeps the English match only for failures that carry no code", () => {
    expect(isProviderAuthenticationError("Missing authentication header")).toBe(
      true,
    );
    expect(
      isProviderAuthenticationError("Missing authentication header", "timeout"),
    ).toBe(true);
  });

  it("does not tell a signed-out user to update their provider key", () => {
    // The browser codes every 401 without a body code `unauthorized`; the
    // chat POST and framework auth both answer a signed-out session that way.
    const normalized = normalizeChatError("Unauthorized", "unauthorized");
    expect(normalized.message).not.toBe(PROVIDER_CREDENTIAL_REJECTED_MESSAGE);
    expect(isProviderAuthenticationError("Unauthorized", "unauthorized")).toBe(
      false,
    );
    // A provider's own rejection still reads as one.
    expect(
      normalizeChatError("invalid x-api-key", "authentication_error").message,
    ).toBe(PROVIDER_CREDENTIAL_REJECTED_MESSAGE);
    expect(
      isProviderAuthenticationError(
        "invalid x-api-key",
        "authentication_error",
      ),
    ).toBe(true);
  });

  it("reads a bare 401/403 status as a rate limit when its text says so", () => {
    for (const code of ["http_403", "http_401"]) {
      const normalized = normalizeChatError("Rate limit exceeded", code);
      expect(normalized.message, code).toBe(
        "The model provider is rate-limiting this chat right now. Wait a moment, then retry.",
      );
      expect(
        isProviderAuthenticationError("Rate limit exceeded", code),
        code,
      ).toBe(false);
    }
    expect(normalizeChatError("Forbidden", "http_403").message).toBe(
      PROVIDER_CREDENTIAL_REJECTED_MESSAGE,
    );
  });
});

describe("credential store lookup failures", () => {
  const serverMessage =
    "Could not read your saved connections. Reconnect the connection if the issue continues.";

  it("normalizes the code to the non-retryable guidance", () => {
    expect(
      normalizeChatError(serverMessage, "credential_store_lookup_failed"),
    ).toStrictEqual({ message: CREDENTIAL_STORE_LOOKUP_FAILED_MESSAGE });
    expect(CREDENTIAL_STORE_LOOKUP_FAILED_MESSAGE).toBe(serverMessage);
    expect(
      formatChatErrorText(
        serverMessage,
        undefined,
        "credential_store_lookup_failed",
      ),
    ).toBe(`Error: ${serverMessage}`);
    expect(CREDENTIAL_STORE_LOOKUP_FAILED_MESSAGE).not.toMatch(
      /try again|retry|temporar|moment/i,
    );
  });

  it("keeps the raw server text as details when the code's copy differs", () => {
    const raw = "credential store timed out on org lookup";
    expect(
      normalizeChatError(raw, "credential_store_lookup_failed"),
    ).toStrictEqual({
      message: CREDENTIAL_STORE_LOOKUP_FAILED_MESSAGE,
      details: raw,
    });
  });

  it("looks up the localized key rather than returning English", () => {
    const keys: string[] = [];
    const translated = localizeKnownChatErrorText(
      formatChatErrorText(
        serverMessage,
        undefined,
        "credential_store_lookup_failed",
      ),
      (key, options) => {
        keys.push(key);
        return interpolate(key, options);
      },
    );

    expect(keys).toContain(
      "agentChat.errorMessages.credentialStoreLookupFailed",
    );
    expect(translated).toBe(
      "Fehler: Gespeicherte Verbindungen konnten nicht gelesen werden. Stelle die Verbindung neu her, wenn das Problem weiterhin besteht.",
    );
  });
});

describe("run outcomes the browser reads from the server's record", () => {
  it("has localized copy for every terminal message", () => {
    for (const message of [
      RUN_INTERRUPTED_MESSAGE,
      RUN_FAILED_MESSAGE,
      RUN_UNVERIFIED_MESSAGE,
      RUN_SIGNED_OUT_MESSAGE,
    ]) {
      const formatted = formatChatErrorText(message);
      expect(
        localizeKnownChatErrorText(formatted, (key) => `localized:${key}`),
        message,
      ).toMatch(/^localized:agentChat\.errorMessages\./);
    }
  });
});

describe("AN Studio daily cap", () => {
  it("shows the reset time instead of the provider rate-limit text", () => {
    const raw =
      "Daily credit limit reached. It resets at 2026-12-16T00:00:00.000Z.";
    expect(normalizeChatError(raw, "an_studio_limit_reached").message).toBe(
      raw,
    );
  });
});
