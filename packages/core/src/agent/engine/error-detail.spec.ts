import { describe, expect, it } from "vitest";

import {
  BUILDER_GATEWAY_INTERNAL_ERROR_CODE,
  canonicalizeBuilderGatewayErrorCode,
  classifyProviderError,
  classifyTerminalErrorCode,
  describeErrorWithCauses,
  isBareProviderRejectionMessage,
  isBuilderCreditLimitErrorCode,
  isBuilderGatewayInternalErrorMessage,
  isCreditsLimitErrorCode,
  isGenericInternalServerErrorMessage,
  isInvalidAttachmentProviderMessage,
  isProviderConnectionError,
  isProviderConnectionErrorMessage,
  isRejectedRequestErrorCode,
  isStudioLimitMessage,
  isTerminalRecoveryErrorCode,
  studioLimitKind,
} from "./error-detail.js";

describe("credit error codes", () => {
  it.each([
    ["  CrEdItS-LiMiT-DaIlY  ", true],
    ["\tCREDITS-LIMIT-monthly\n", true],
    ["  HtTp_402  ", false],
  ])("recognizes %j as terminal credit exhaustion", (code, explicit) => {
    expect(isBuilderCreditLimitErrorCode(code)).toBe(explicit);
    expect(isCreditsLimitErrorCode(code)).toBe(true);
    expect(isTerminalRecoveryErrorCode(code)).toBe(true);
  });

  it.each([
    undefined,
    "",
    "credits_limit_daily",
    "xcredits-limit",
    "http_4020",
    "http_500",
  ])("does not classify %j as credit exhaustion", (code) => {
    expect(isBuilderCreditLimitErrorCode(code)).toBe(false);
    expect(isCreditsLimitErrorCode(code)).toBe(false);
    expect(isTerminalRecoveryErrorCode(code)).toBe(false);
  });
});

describe("describeErrorWithCauses", () => {
  it("returns the bare message when there is no cause", () => {
    expect(describeErrorWithCauses(new Error("Connection error."))).toBe(
      "Connection error.",
    );
  });

  it("appends the cause chain with each link's code", () => {
    const socket = Object.assign(new Error("other side closed"), {
      code: "UND_ERR_SOCKET",
    });
    const fetchFailed = new Error("fetch failed", { cause: socket });
    const apiError = new Error("Connection error.", { cause: fetchFailed });

    expect(describeErrorWithCauses(apiError)).toBe(
      "Connection error. (cause: fetch failed <- UND_ERR_SOCKET other side closed)",
    );
  });

  it("bounds the chain and survives a cycle", () => {
    const deepest = new Error("l5");
    let err: Error = deepest;
    for (const label of ["l4", "l3", "l2", "l1"]) {
      err = new Error(label, { cause: err });
    }
    (deepest as Error & { cause?: unknown }).cause = err;

    const described = describeErrorWithCauses(err);
    expect(described).toBe("l1 (cause: l2 <- l3 <- l4 <- l5)");
  });

  it("handles non-Error values", () => {
    expect(describeErrorWithCauses("boom")).toBe("boom");
  });
});

describe("isBuilderCreditLimitErrorCode", () => {
  it("matches explicit Builder credit-limit codes but not generic HTTP 402", () => {
    expect(isBuilderCreditLimitErrorCode("credits-limit-monthly")).toBe(true);
    expect(isBuilderCreditLimitErrorCode("HTTP_402")).toBe(false);
  });
});

describe("isGenericInternalServerErrorMessage", () => {
  it("recognizes generic HTTP 500 stream messages", () => {
    expect(isGenericInternalServerErrorMessage("Internal Server Error")).toBe(
      true,
    );
    expect(
      isGenericInternalServerErrorMessage("HTTP 500 Internal Server Error"),
    ).toBe(true);
    expect(isGenericInternalServerErrorMessage("500")).toBe(true);
  });

  it("does not classify arbitrary messages that mention an internal error", () => {
    expect(
      isGenericInternalServerErrorMessage(
        "The internal server error was fixed",
      ),
    ).toBe(false);
  });
});

describe("isProviderConnectionErrorMessage", () => {
  it("matches the AI SDK RetryError wrapper around a TLS reset", () => {
    const wrapped =
      "Failed after 2 attempts. Last error: Cannot connect to API: " +
      "0029217D3D7F0000:error:0A000438:SSL routines:ssl3_read_bytes:" +
      "tlsv1 alert internal error:ssl/record/rec_layer_s3.c:918:SSL alert number 80";
    expect(isProviderConnectionErrorMessage(wrapped)).toBe(true);
  });

  it("matches the bare provider SDK phrasings", () => {
    expect(isProviderConnectionErrorMessage("Connection error.")).toBe(true);
    expect(
      isProviderConnectionErrorMessage("Cannot connect to API: ECONNRESET"),
    ).toBe(true);
  });

  it("does not match unrelated failures", () => {
    expect(isProviderConnectionErrorMessage("context length exceeded")).toBe(
      false,
    );
    expect(isProviderConnectionErrorMessage("429 status code")).toBe(false);
  });

  it("classifies the terminal codes production actually persisted as unknown", () => {
    expect(
      classifyTerminalErrorCode(
        "Failed after 2 attempts. Last error: Cannot connect to API: tlsv1 alert internal error",
      ),
    ).toBe("provider_network_error");
    expect(
      classifyTerminalErrorCode(
        '{"type":"error","error":{"details":null,"type":"overloaded_error","message":"Overloaded"},"request_id":"req_1"}',
      ),
    ).toBe("overloaded_error");
    expect(
      classifyTerminalErrorCode(
        "Failed after 2 attempts. Last error: Too Many Requests",
      ),
    ).toBe("http_429");
    expect(classifyTerminalErrorCode("Request timed out.")).toBe("timeout");
    expect(
      classifyTerminalErrorCode("ERR_SSL_TLSV1_ALERT_INTERNAL_ERROR"),
    ).toBe("provider_network_error");
    expect(
      classifyTerminalErrorCode(
        "Builder gateway stream ended without a stop event",
      ),
    ).toBe("builder_gateway_network_error");
  });

  it("names deterministic failures instead of leaving them unknown", () => {
    expect(classifyTerminalErrorCode("Missing Authentication header")).toBe(
      "authentication_error",
    );
    expect(
      classifyTerminalErrorCode(
        "Function tools with reasoning_effort are not supported for gpt-5.6-luna in /v1/chat/completions.",
      ),
    ).toBe("provider_config_error");
    expect(classifyTerminalErrorCode(undefined)).toBe(undefined);
    expect(
      classifyTerminalErrorCode("Bad request (request_id: req_a529b429c)"),
    ).toBe(undefined);
  });

  it.each([
    "image exceeds 5 MB maximum: 7340032 bytes > 5242880 bytes",
    "Could not process image",
    "Invalid image.",
    "You uploaded an unsupported image. Please make sure your image is below 20 MB in size.",
    "Unable to process input image. Please retry.",
    "Provided image is not valid.",
    "Image too large",
  ])(
    "recognizes a provider image rejection without a status: %s",
    (message) => {
      expect(isInvalidAttachmentProviderMessage(message)).toBe(true);
      // The message alone cannot say a request carried an attachment, so only
      // the attachment-aware stop path may name it; a text-only run keeps Retry.
      expect(classifyTerminalErrorCode(message)).toBe(undefined);
    },
  );

  it.each([
    "Image generation is not supported for this model.",
    "Prompt is too long for this model; the attached image exceeds the input token limit.",
  ])("leaves an image-adjacent non-rejection unclassified: %s", (message) => {
    expect(classifyTerminalErrorCode(message)).toBeUndefined();
  });

  it("names the Builder gateway internal-error envelope", () => {
    expect(
      classifyTerminalErrorCode(
        "Sorry, we ran into an issue processing your request. ERROR ID: bebaeb5da13441539790834b63ff955a",
      ),
    ).toBe(BUILDER_GATEWAY_INTERNAL_ERROR_CODE);
    expect(
      classifyTerminalErrorCode(
        "Sorry, this was caused by an internal error. ERROR ID: ee0d523bbb22473387d71fd97da220ea",
      ),
    ).toBe(BUILDER_GATEWAY_INTERNAL_ERROR_CODE);
  });

  it("keeps a more specific upstream classification over the envelope", () => {
    expect(
      classifyTerminalErrorCode(
        "Overloaded. ERROR ID: bebaeb5da13441539790834b63ff955a",
      ),
    ).toBe("overloaded_error");
  });

  it("does not read an ordinary id as the envelope", () => {
    expect(
      isBuilderGatewayInternalErrorMessage("Bad request (request id: req_9)"),
    ).toBe(false);
    expect(isBuilderGatewayInternalErrorMessage("error id: abc")).toBe(false);
    expect(classifyTerminalErrorCode("Bad request, no id at all")).toBe(
      undefined,
    );
  });

  it("canonicalizes coded and message-only Builder envelopes", () => {
    const envelope =
      "Sorry, we ran into an issue processing your request. ERROR ID: bebaeb5da13441539790834b63ff955a";
    expect(
      canonicalizeBuilderGatewayErrorCode("provider_internal_error", envelope),
    ).toBe(BUILDER_GATEWAY_INTERNAL_ERROR_CODE);
    expect(canonicalizeBuilderGatewayErrorCode(undefined, envelope)).toBe(
      BUILDER_GATEWAY_INTERNAL_ERROR_CODE,
    );
    expect(
      canonicalizeBuilderGatewayErrorCode(
        "provider_internal_error",
        "upstream provider failed",
      ),
    ).toBe("provider_internal_error");
    expect(
      canonicalizeBuilderGatewayErrorCode(
        "provider_internal_error",
        "Provider failed. ERROR ID: bebaeb5da13441539790834b63ff955a",
      ),
    ).toBe("provider_internal_error");
    expect(canonicalizeBuilderGatewayErrorCode("rate_limited", envelope)).toBe(
      "rate_limited",
    );
    expect(
      canonicalizeBuilderGatewayErrorCode(
        "invalid_request",
        "Internal Server Error",
      ),
    ).toBe(BUILDER_GATEWAY_INTERNAL_ERROR_CODE);
    expect(
      canonicalizeBuilderGatewayErrorCode("invalid_request", "Bad request"),
    ).toBe("invalid_request");
  });

  it("classifies a provider error identically however it arrived", () => {
    const apiError = Object.assign(new Error("Rate limit reached"), {
      statusCode: 429,
      isRetryable: true,
    });
    expect(classifyProviderError(apiError)).toEqual({
      errorCode: "http_429",
      statusCode: 429,
      providerRetryable: true,
    });

    const retryError = Object.assign(
      new Error("Failed after 2 attempts. Last error: Rate limit reached"),
      { lastError: apiError },
    );
    expect(classifyProviderError(retryError)).toEqual({
      errorCode: "http_429",
      statusCode: 429,
      providerRetryable: true,
    });
  });

  it("reads an HTTP status a provider client keeps on the wrapped cause", () => {
    // ai-sdk-ollama wraps ollama-js's ResponseError, which names it status_code.
    const response = Object.assign(new Error("model failed"), {
      name: "ResponseError",
      status_code: 500,
    });
    const wrapped = new Error("model failed", { cause: response });
    expect(classifyProviderError(wrapped)).toEqual({
      errorCode: "http_500",
      statusCode: 500,
    });
    expect(classifyProviderError(response)).toEqual({
      errorCode: "http_500",
      statusCode: 500,
    });
    expect(
      classifyProviderError(
        new Error("model failed", {
          cause: Object.assign(new Error("not http"), { status_code: 7 }),
        }),
      ),
    ).toEqual({});
  });

  it("falls back to the message when the provider error carries no status", () => {
    expect(
      classifyProviderError(
        new Error(
          "Failed after 2 attempts. Last error: Cannot connect to API: reset",
        ),
      ),
    ).toEqual({ errorCode: "provider_network_error", providerRetryable: true });

    expect(
      classifyProviderError(new Error("upstream reported overloaded_error")),
    ).toEqual({ errorCode: "overloaded_error" });
  });

  it("leaves a deterministic provider 400 retryable-free", () => {
    const badRequest = Object.assign(
      new Error(
        "Function tools with reasoning_effort are not supported for gpt-5.6-luna in /v1/chat/completions.",
      ),
      { statusCode: 400, isRetryable: false },
    );
    expect(classifyProviderError(badRequest)).toEqual({
      errorCode: "http_400",
      statusCode: 400,
      providerRetryable: false,
    });
  });

  it.each([
    [400, "Invalid 'input[0].content[1].file_url': string too long."],
    [422, "Unsupported image format for media_type image/tiff."],
    [400, "The image size exceeds the provider's maximum allowed size."],
    [400, "Could not process image"],
    [400, "Invalid image."],
  ])(
    "classifies a structured attachment rejection with status %i as non-retryable",
    (statusCode, message) => {
      const providerError = Object.assign(new Error(message), {
        statusCode,
        isRetryable: true,
      });

      expect(classifyProviderError(providerError)).toEqual({
        errorCode: "invalid_attachment",
        statusCode,
        providerRetryable: false,
      });
    },
  );

  it("classifies a structured invalid URL download as non-retryable", () => {
    const providerError = Object.assign(new Error("Failed to download file"), {
      statusCode: 400,
      isRetryable: true,
      data: {
        error: {
          code: "invalid_value",
          message: "Failed to download file",
          param: "url",
        },
      },
    });

    expect(classifyProviderError(providerError)).toEqual({
      errorCode: "invalid_attachment",
      statusCode: 400,
      providerRetryable: false,
    });
  });

  it("keeps an unqualified file download error retryable", () => {
    const providerError = Object.assign(new Error("Failed to download file"), {
      statusCode: 400,
      isRetryable: true,
    });

    expect(classifyProviderError(providerError)).toEqual({
      errorCode: "http_400",
      statusCode: 400,
      providerRetryable: true,
    });
  });

  it.each([
    [400, "Function tools with reasoning_effort are not supported."],
    [400, "Image generation is not supported for this model."],
    [413, "The file is too large for this request."],
    [400, "Invalid file path: /workspace/docs/report.pdf"],
    [
      422,
      "Prompt length exceeds the limit for a request with an attached file.",
    ],
    [
      422,
      "Prompt is too long for this model; the attached image exceeds the input token limit.",
    ],
  ])(
    "leaves unrelated provider status %i errors outside attachment classification",
    (statusCode, message) => {
      const providerError = Object.assign(new Error(message), {
        statusCode,
        isRetryable: false,
      });

      expect(classifyProviderError(providerError)).toEqual({
        errorCode: `http_${statusCode}`,
        statusCode,
        providerRetryable: false,
      });
    },
  );

  it("finds the transport failure on the cause chain", () => {
    const err = new Error("stream failed", {
      cause: new Error("Connection error."),
    });
    expect(isProviderConnectionError(err)).toBe(true);
    expect(isProviderConnectionError(new Error("bad request"))).toBe(false);
  });

  it("classifies a bare 403 as a transient rejection instead of a credential error", () => {
    const bareForbidden = Object.assign(
      new Error("403 status code (no body)"),
      { statusCode: 403 },
    );
    expect(classifyProviderError(bareForbidden)).toEqual({
      errorCode: "provider_transient_rejection",
      statusCode: 403,
      providerRetryable: true,
    });
  });

  it("keeps a structured 403 message as an ordinary http_403", () => {
    const namedRejection = Object.assign(
      new Error("Invalid API key provided"),
      { statusCode: 403 },
    );
    expect(classifyProviderError(namedRejection)).toEqual({
      errorCode: "http_403",
      statusCode: 403,
    });
  });

  it("keeps http_403 for a message that only starts with the status echo but names a reason", () => {
    const partialEcho = Object.assign(
      new Error("403 status code: invalid API key"),
      { statusCode: 403 },
    );
    expect(classifyProviderError(partialEcho)).toEqual({
      errorCode: "http_403",
      statusCode: 403,
    });
  });
});

describe("classifyProviderError explicit non-retryable 403", () => {
  it("keeps http_403 when the SDK says an opaque 403 is not retryable", () => {
    const err = Object.assign(new Error("Forbidden"), {
      statusCode: 403,
      isRetryable: false,
    });
    const classified = classifyProviderError(err);
    expect(classified.errorCode).toBe("http_403");
    expect(classified.providerRetryable).toBe(false);
  });
});

describe("isBareProviderRejectionMessage", () => {
  it("matches an SDK/proxy status echo with no reason", () => {
    expect(isBareProviderRejectionMessage("")).toBe(true);
    expect(isBareProviderRejectionMessage("Forbidden")).toBe(true);
    expect(isBareProviderRejectionMessage("403 status code (no body)")).toBe(
      true,
    );
    expect(isBareProviderRejectionMessage("Builder gateway returned 403")).toBe(
      true,
    );
  });

  it("does not match a message that names an actual reason", () => {
    expect(isBareProviderRejectionMessage("Invalid API key provided")).toBe(
      false,
    );
    expect(
      isBareProviderRejectionMessage("User is not authorized for this space"),
    ).toBe(false);
    expect(
      isBareProviderRejectionMessage("403 status code: invalid API key"),
    ).toBe(false);
  });

  it("matches the exact status-echo forms with no reason", () => {
    expect(isBareProviderRejectionMessage("403 status code")).toBe(true);
    expect(isBareProviderRejectionMessage("403 status code (no body)")).toBe(
      true,
    );
  });
});

describe("classifyProviderError retryAfterMs", () => {
  it("reads a seconds-form retry-after off the error's own responseHeaders", () => {
    const apiError = Object.assign(new Error("Too many requests"), {
      statusCode: 429,
      responseHeaders: { "retry-after": "5" },
    });
    expect(classifyProviderError(apiError).retryAfterMs).toBe(5000);
  });

  it("reads retry-after off the AI SDK RetryError's unwrapped lastError", () => {
    const apiError = Object.assign(new Error("Too many requests"), {
      statusCode: 429,
      responseHeaders: { "Retry-After": "5" },
    });
    const retryError = Object.assign(
      new Error("Failed after 2 attempts. Last error: Too many requests"),
      { lastError: apiError },
    );
    expect(classifyProviderError(retryError).retryAfterMs).toBe(5000);
  });

  it("falls back to a plain .cause when neither the error nor lastError carries headers", () => {
    const err = Object.assign(new Error("upstream failure"), {
      cause: { responseHeaders: { "retry-after": "5" } },
    });
    expect(classifyProviderError(err).retryAfterMs).toBe(5000);
  });

  it("parses an HTTP-date retry-after into a millisecond delta", () => {
    const future = new Date(Date.now() + 7000).toUTCString();
    const apiError = Object.assign(new Error("Too many requests"), {
      statusCode: 429,
      responseHeaders: { "retry-after": future },
    });
    const ms = classifyProviderError(apiError).retryAfterMs;
    expect(ms).toBeGreaterThan(6000);
    expect(ms).toBeLessThanOrEqual(7000);
  });

  it("leaves retryAfterMs undefined with no header present", () => {
    const apiError = Object.assign(new Error("Too many requests"), {
      statusCode: 429,
    });
    expect(classifyProviderError(apiError).retryAfterMs).toBeUndefined();
  });

  it("caps an oversized retry-after at 60s instead of trusting it outright", () => {
    const apiError = Object.assign(new Error("Too many requests"), {
      statusCode: 429,
      responseHeaders: { "retry-after": "600" },
    });
    expect(classifyProviderError(apiError).retryAfterMs).toBe(60_000);
  });
});

describe("request_not_read", () => {
  it("is a rejected request, so it is terminal and never resent unchanged", () => {
    expect(isRejectedRequestErrorCode("request_not_read")).toBe(true);
    expect(isTerminalRecoveryErrorCode("request_not_read")).toBe(true);
    expect(isTerminalRecoveryErrorCode("Request_Not_Read")).toBe(true);
  });

  it("survives Builder gateway canonicalization unchanged", () => {
    expect(
      canonicalizeBuilderGatewayErrorCode(
        "request_not_read",
        'Model "gpt-test" did not read the request',
      ),
    ).toBe("request_not_read");
  });
});

describe("classifyProviderError AN Studio daily cap", () => {
  it("keeps an_studio_limit_reached instead of retagging the 429 as http_429", () => {
    const err = Object.assign(new Error("Daily credit limit reached."), {
      statusCode: 429,
      errorCode: "an_studio_limit_reached",
    });
    expect(classifyProviderError(err).errorCode).toBe(
      "an_studio_limit_reached",
    );
  });
});

describe("studioLimitKind", () => {
  it.each([
    ["Daily credit limit reached. Resets at 5pm.", "daily"],
    ["Error: Daily credit limit reached. Resets at 5pm.", "daily"],
    ["This workspace's monthly credit limit is reached.", "monthly"],
    ["Error: This workspace's monthly credit limit is reached.", "monthly"],
    ["The agent said: Daily credit limit reached.", null],
    ["Error: something else", null],
  ])("reads %j as %j", (text, kind) => {
    expect(studioLimitKind(text)).toBe(kind);
    expect(isStudioLimitMessage(text)).toBe(kind !== null);
  });
});
