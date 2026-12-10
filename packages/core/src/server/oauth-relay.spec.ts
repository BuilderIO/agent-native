import { mockEvent } from "h3";
import { afterEach, describe, expect, it, vi } from "vitest";

import { resetAppConfigForTests } from "../app-config/store.js";
import { parseOAuthRelayRedeemBody } from "../shared/oauth-relay.js";
import { resolvePublicAppOriginConfig } from "./app-origin-config.js";
import {
  getOAuthRelayEndpoints,
  isSameOriginOAuthRelayRedeem,
  readOAuthRelayStartRequest,
} from "./oauth-relay.js";

const STATE = "nonce0123456789abcdefghijklmnopqrstuv.signature";

function withRelay(value: string | undefined) {
  if (value === undefined) vi.stubEnv("AGENT_NATIVE_OAUTH_RELAY_URL", "");
  else vi.stubEnv("AGENT_NATIVE_OAUTH_RELAY_URL", value);
  resetAppConfigForTests();
}

afterEach(() => {
  vi.unstubAllEnvs();
  resetAppConfigForTests();
});

describe("OAuth relay configuration", () => {
  it("is absent, and projects nothing to the browser, when unset", () => {
    withRelay(undefined);
    expect(getOAuthRelayEndpoints()).toBeNull();
    expect(resolvePublicAppOriginConfig()?.oauthRelayUrl).toBeUndefined();
    expect(
      readOAuthRelayStartRequest(
        mockEvent(new Request("https://app.example.test/start")),
      ),
    ).toEqual({ requested: false });
  });

  it("derives both relay endpoints from the base URL and projects it", () => {
    withRelay("https://relay.example.test/agent-native/oauth/relay");
    expect(getOAuthRelayEndpoints()).toEqual({
      callbackUrl:
        "https://relay.example.test/agent-native/oauth/relay/callback",
      resultUrl: "https://relay.example.test/agent-native/oauth/relay/result",
    });
    expect(resolvePublicAppOriginConfig()?.oauthRelayUrl).toBe(
      "https://relay.example.test/agent-native/oauth/relay",
    );
  });

  it("reports a relay start the deployment cannot serve", () => {
    withRelay(undefined);
    expect(
      readOAuthRelayStartRequest(
        mockEvent(new Request("https://app.example.test/start?oauthRelay=1")),
      ),
    ).toEqual({ requested: true, endpoints: null });
  });
});

describe("OAuth relay redeem origin gate", () => {
  function redeem(headers: Record<string, string>) {
    return mockEvent(
      new Request("https://app.example.test/_agent-native/builder/callback", {
        method: "POST",
        headers: { host: "app.example.test", ...headers },
      }),
    );
  }

  it("accepts a same-origin fetch", () => {
    expect(
      isSameOriginOAuthRelayRedeem(redeem({ "sec-fetch-site": "same-origin" })),
    ).toBe(true);
  });

  it.each(["cross-site", "same-site", "none"])(
    "rejects Sec-Fetch-Site %s",
    (site) => {
      expect(
        isSameOriginOAuthRelayRedeem(
          redeem({
            "sec-fetch-site": site,
            origin: "https://app.example.test",
          }),
        ),
      ).toBe(false);
    },
  );

  it("falls back to Origin only when fetch metadata is absent", () => {
    expect(
      isSameOriginOAuthRelayRedeem(
        redeem({ origin: "https://app.example.test" }),
      ),
    ).toBe(true);
    expect(
      isSameOriginOAuthRelayRedeem(
        redeem({ origin: "https://attacker.example.test" }),
      ),
    ).toBe(false);
  });

  it("rejects a request with no origin signal at all", () => {
    expect(isSameOriginOAuthRelayRedeem(redeem({}))).toBe(false);
  });
});

describe("OAuth relay redeem body", () => {
  it("accepts a code or an error, never both or neither", () => {
    expect(parseOAuthRelayRedeemBody({ state: STATE, code: "c" })).toEqual({
      state: STATE,
      code: "c",
    });
    expect(
      parseOAuthRelayRedeemBody({ state: STATE, error: "access_denied" }),
    ).toEqual({ state: STATE, error: "access_denied" });
    expect(
      parseOAuthRelayRedeemBody({ state: STATE, code: "c", error: "e" }),
    ).toBeNull();
    expect(parseOAuthRelayRedeemBody({ state: STATE })).toBeNull();
  });

  it("rejects a state the relay could not have keyed", () => {
    expect(parseOAuthRelayRedeemBody({ state: "short", code: "c" })).toBeNull();
    expect(
      parseOAuthRelayRedeemBody({ state: `${STATE}/../x`, code: "c" }),
    ).toBeNull();
  });
});
