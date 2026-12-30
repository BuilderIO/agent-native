import { afterEach, describe, expect, it } from "vitest";

import { runWithRequestContext } from "../server/request-context.js";
import {
  flushTracking,
  registerTrackingProvider,
  unregisterTrackingProvider,
} from "../tracking/registry.js";
import type { TrackingEvent } from "../tracking/types.js";
import {
  CREDENTIAL_FALLBACK_EVENT,
  recordCredentialFallback,
} from "./fallback-telemetry.js";

function captureEvents(): TrackingEvent[] {
  const events: TrackingEvent[] = [];
  registerTrackingProvider({
    name: "qa-capture",
    track(event) {
      events.push(event);
    },
  });
  return events;
}

describe("recordCredentialFallback", () => {
  afterEach(() => unregisterTrackingProvider("qa-capture"));

  it("sends the fallback, the requested name and the name that answered", async () => {
    const events = captureEvents();
    await runWithRequestContext({ userEmail: "alice@example.com" }, () => {
      recordCredentialFallback("gemini-key-alias", {
        name: "GOOGLE_GENERATIVE_AI_API_KEY",
        answeredBy: "GEMINI_API_KEY",
      });
    });
    await flushTracking();

    expect(events).toHaveLength(1);
    expect(events[0]?.name).toBe(CREDENTIAL_FALLBACK_EVENT);
    expect(events[0]?.properties).toMatchObject({
      fallback: "gemini-key-alias",
      credential_name: "GOOGLE_GENERATIVE_AI_API_KEY",
      answered_by: "GEMINI_API_KEY",
    });
  });

  it("sends one event per fallback and name in a request", async () => {
    const events = captureEvents();
    const recordTwice = () => {
      recordCredentialFallback("deploy-env", { name: "OPENAI_API_KEY" });
      recordCredentialFallback("deploy-env", { name: "OPENAI_API_KEY" });
      recordCredentialFallback("deploy-env", { name: "STRIPE_SECRET_KEY" });
    };
    await runWithRequestContext(
      { userEmail: "alice@example.com" },
      recordTwice,
    );
    await runWithRequestContext(
      { userEmail: "alice@example.com" },
      recordTwice,
    );
    await flushTracking();

    expect(events.map((event) => event.properties?.credential_name)).toEqual([
      "OPENAI_API_KEY",
      "STRIPE_SECRET_KEY",
      "OPENAI_API_KEY",
      "STRIPE_SECRET_KEY",
    ]);
  });

  it("leaves out answered_by when the requested name answered", async () => {
    const events = captureEvents();
    await runWithRequestContext({ userEmail: "alice@example.com" }, () => {
      recordCredentialFallback("solo-row", {
        name: "OPENAI_API_KEY",
        answeredBy: "OPENAI_API_KEY",
      });
    });
    await flushTracking();

    expect(events[0]?.properties).not.toHaveProperty("answered_by");
  });
});
