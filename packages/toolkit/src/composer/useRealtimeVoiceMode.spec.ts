// @vitest-environment happy-dom

import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ComposerRuntimeAdaptersProvider } from "./runtime-adapters.js";
import {
  createRealtimeVoiceGreetingEvent,
  createRealtimeVoiceGreetingStarter,
  createRealtimeVoiceLanguageUpdate,
  createRealtimeVoicePreferenceUpdate,
  createRealtimeVoiceResponseCoordinator,
  createRealtimeVoiceSession,
  createRealtimeVoiceSessionWithCapability,
  createRealtimeVoiceTranscriptSequencer,
  createRealtimeVoiceConnectionTimeout,
  createRealtimeVoiceConnectionGate,
  createRealtimeVoiceAudioConstraints,
  createRealtimeVoiceToolManifestCoordinator,
  executeRealtimeVoiceTool,
  extractCompletedRealtimeVoiceTranscript,
  extractRealtimeVoiceFunctionCalls,
  extractRealtimeVoiceSessionTools,
  isRealtimeVoiceAbortError,
  isRealtimeVoiceSetupRequiredError,
  listenForRealtimeVoicePageHide,
  mergeRealtimeVoiceToolManifest,
  normalizeRealtimeVoicePreferences,
  REALTIME_VOICE_AUDIO_CONSTRAINTS,
  replaceRealtimeVoiceMicrophone,
  realtimeVoiceReasoningEffort,
  resolveRealtimeVoiceLanguage,
  shouldRestoreRealtimeVoiceTranscriptThread,
  useRealtimeVoiceModeCopy,
} from "./useRealtimeVoiceMode.js";
import type { RealtimeVoiceFunctionTool } from "./useRealtimeVoiceMode.js";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function realtimeTool(name: string): RealtimeVoiceFunctionTool {
  return {
    type: "function",
    name,
    description: `Call ${name}`,
    parameters: { type: "object", properties: {} },
  };
}

describe("Realtime voice localization", () => {
  it("uses app overrides from the modern agentChat namespace", () => {
    const container = document.createElement("div");
    const root = createRoot(container);
    let startVoiceModeLabel = "";

    function Consumer() {
      startVoiceModeLabel = useRealtimeVoiceModeCopy().startVoiceMode;
      return null;
    }

    act(() => {
      root.render(
        createElement(ComposerRuntimeAdaptersProvider, {
          adapters: {
            translate: (key, options) =>
              key === "agentChat.voiceMode.start"
                ? "Modern voice override"
                : String(options?.defaultValue ?? key),
          },
          children: createElement(Consumer),
        }),
      );
    });

    expect(startVoiceModeLabel).toBe("Modern voice override");
    act(() => root.unmount());
  });
});

describe("Realtime voice client transport", () => {
  it("normalizes persisted preferences and resolves Auto from the browser language", () => {
    expect(
      normalizeRealtimeVoicePreferences({
        language: "en",
        intelligence: "deep",
        voice: "cedar",
      }),
    ).toEqual({
      language: "en",
      intelligence: "deep",
      voice: "cedar",
      intelligenceChosen: true,
    });
    expect(
      normalizeRealtimeVoicePreferences({
        language: "xx",
        intelligence: "maximum",
        voice: "unknown",
      }),
    ).toEqual({
      language: "auto",
      intelligence: "instant",
      voice: "marin",
      intelligenceChosen: false,
    });
    expect(resolveRealtimeVoiceLanguage("auto", ["en-US", "fr"])).toBe("en");
    expect(resolveRealtimeVoiceLanguage("auto", ["nl-NL"])).toBe("en");
  });

  it("maps inline intelligence and language controls to a safe session update", () => {
    expect(realtimeVoiceReasoningEffort("instant")).toBe("minimal");
    expect(realtimeVoiceReasoningEffort("balanced")).toBe("low");
    expect(realtimeVoiceReasoningEffort("deep")).toBe("medium");
    expect(
      createRealtimeVoicePreferenceUpdate(
        { language: "auto", intelligence: "balanced", voice: "cedar" },
        { browserLanguages: ["en-US"], includeVoice: true },
      ),
    ).toEqual({
      type: "session.update",
      session: {
        type: "realtime",
        reasoning: { effort: "low" },
        audio: {
          input: {
            transcription: {
              model: "gpt-4o-mini-transcribe",
              language: "en",
            },
          },
          output: { voice: "cedar" },
        },
      },
    });
  });

  it("updates GPT-Live reasoning without sending startup-only audio fields", () => {
    expect(
      createRealtimeVoicePreferenceUpdate(
        { language: "es", intelligence: "deep", voice: "cedar" },
        { protocol: "live", includeVoice: true },
      ),
    ).toEqual({
      type: "session.update",
      session: {
        delegation: {
          type: "responses",
          responses: { reasoning: { effort: "high" } },
        },
      },
    });
  });

  it("gives each intelligence level its own GPT-Live reasoning effort", () => {
    expect(realtimeVoiceReasoningEffort("instant", "live")).toBe("low");
    expect(realtimeVoiceReasoningEffort("balanced", "live")).toBe("medium");
    expect(realtimeVoiceReasoningEffort("deep", "live")).toBe("high");
  });

  it("treats an old save's default level as not picked, and keeps a new pick and the app's default", () => {
    expect(
      normalizeRealtimeVoicePreferences({
        language: "en",
        intelligence: "instant",
        voice: "cedar",
      }).intelligenceChosen,
    ).toBe(false);
    expect(
      normalizeRealtimeVoicePreferences({
        language: "en",
        intelligence: "instant",
        voice: "cedar",
        intelligenceChosen: true,
      }),
    ).toMatchObject({ intelligence: "instant", intelligenceChosen: true });
    expect(
      normalizeRealtimeVoicePreferences({
        language: "en",
        intelligence: "balanced",
        voice: "cedar",
        intelligenceChosen: false,
      }),
    ).toMatchObject({ intelligence: "balanced", intelligenceChosen: false });
  });

  it("maps instant intelligence to a supported GPT-Live reasoning effort", () => {
    expect(
      createRealtimeVoicePreferenceUpdate(
        { language: "auto", intelligence: "instant", voice: "cedar" },
        { protocol: "live" },
      ),
    ).toEqual({
      type: "session.update",
      session: {
        delegation: {
          type: "responses",
          responses: { reasoning: { effort: "low" } },
        },
      },
    });
  });

  it("updates the active GPT-Live language through appended instructions", () => {
    expect(createRealtimeVoiceLanguageUpdate("auto", ["es-MX"])).toEqual({
      type: "session.instructions.append",
      delegation_id: null,
      content: "Speak in es unless the user asks to switch languages.",
    });
  });

  it("prefers the browser and OS default microphone without requiring it", () => {
    expect(REALTIME_VOICE_AUDIO_CONSTRAINTS).toEqual(
      expect.objectContaining({
        deviceId: { ideal: "default" },
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      }),
    );
    expect(createRealtimeVoiceAudioConstraints("studio", true)).toEqual(
      expect.objectContaining({ deviceId: { exact: "studio" } }),
    );
    expect(createRealtimeVoiceAudioConstraints("studio")).toEqual(
      expect.objectContaining({ deviceId: { ideal: "studio" } }),
    );
  });

  it("replaces the live microphone before stopping the previous track", async () => {
    const events: string[] = [];
    const oldTrack = {
      kind: "audio",
      onended: vi.fn(),
      stop: vi.fn(() => events.push("old-stopped")),
    };
    const replacementTrack = { kind: "audio", stop: vi.fn() };
    const replacementStream = {
      getAudioTracks: () => [replacementTrack],
      getTracks: () => [replacementTrack],
    };
    const sender = {
      track: oldTrack,
      replaceTrack: vi.fn(async () => {
        events.push("replaced");
      }),
    };

    await expect(
      replaceRealtimeVoiceMicrophone({
        mediaDevices: {
          getUserMedia: vi.fn(async () => replacementStream),
        } as unknown as Pick<MediaDevices, "getUserMedia">,
        peer: {
          getSenders: () => [sender],
        } as unknown as Pick<RTCPeerConnection, "getSenders">,
        currentStream: {
          getTracks: () => [oldTrack],
        } as unknown as MediaStream,
        deviceId: "studio",
      }),
    ).resolves.toBe(replacementStream);

    expect(events).toEqual(["replaced", "old-stopped"]);
    expect(oldTrack.onended).toBeNull();
    expect(replacementTrack.stop).not.toHaveBeenCalled();
  });

  it("keeps the current microphone when replacing its track fails", async () => {
    const oldTrack = { kind: "audio", stop: vi.fn() };
    const replacementTrack = { kind: "audio", stop: vi.fn() };
    const replacementStream = {
      getAudioTracks: () => [replacementTrack],
      getTracks: () => [replacementTrack],
    };

    await expect(
      replaceRealtimeVoiceMicrophone({
        mediaDevices: {
          getUserMedia: vi.fn(async () => replacementStream),
        } as unknown as Pick<MediaDevices, "getUserMedia">,
        peer: {
          getSenders: () => [
            {
              track: oldTrack,
              replaceTrack: vi.fn(async () => {
                throw new Error("replace failed");
              }),
            },
          ],
        } as unknown as Pick<RTCPeerConnection, "getSenders">,
        currentStream: {
          getTracks: () => [oldTrack],
        } as unknown as MediaStream,
        deviceId: "studio",
      }),
    ).rejects.toThrow("replace failed");

    expect(oldTrack.stop).not.toHaveBeenCalled();
    expect(replacementTrack.stop).toHaveBeenCalledOnce();
  });

  it("times out a connection attempt and supports idempotent cancellation", () => {
    vi.useFakeTimers();
    const onTimeout = vi.fn();
    const cancelFirst = createRealtimeVoiceConnectionTimeout(onTimeout, 1_000);

    cancelFirst();
    cancelFirst();
    vi.advanceTimersByTime(1_000);
    expect(onTimeout).not.toHaveBeenCalled();

    const cancelSecond = createRealtimeVoiceConnectionTimeout(onTimeout, 1_000);

    vi.advanceTimersByTime(999);
    expect(onTimeout).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onTimeout).toHaveBeenCalledOnce();

    cancelSecond();
    vi.useRealTimers();
  });

  it("keeps the handshake deadline armed until session.created", () => {
    vi.useFakeTimers();
    const onTimeout = vi.fn();
    const transportOnly = createRealtimeVoiceConnectionGate(onTimeout, 1_000);

    transportOnly.markTransportReady();
    vi.advanceTimersByTime(1_000);
    expect(onTimeout).toHaveBeenCalledOnce();

    const liveSession = createRealtimeVoiceConnectionGate(onTimeout, 1_000);
    liveSession.markTransportReady();
    liveSession.markSessionCreated();
    vi.advanceTimersByTime(1_000);
    expect(onTimeout).toHaveBeenCalledOnce();
    vi.useRealTimers();
  });

  it("recognizes abort-like DOM errors without relying on Error identity", () => {
    expect(
      isRealtimeVoiceAbortError(
        new DOMException("The operation was aborted", "AbortError"),
      ),
    ).toBe(true);
    expect(isRealtimeVoiceAbortError({ name: "AbortError" })).toBe(true);
    expect(isRealtimeVoiceAbortError(new Error("signal was aborted"))).toBe(
      false,
    );
  });

  it("cleans up realtime transport when the page is hidden", () => {
    const cleanup = vi.fn();
    const stopListening = listenForRealtimeVoicePageHide(cleanup);

    window.dispatchEvent(new Event("pagehide"));
    expect(cleanup).toHaveBeenCalledOnce();

    stopListening();
    window.dispatchEvent(new Event("pagehide"));
    expect(cleanup).toHaveBeenCalledOnce();
  });

  it("creates a same-origin SDP session without exposing a provider key", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response("answer-sdp", {
          status: 200,
          headers: {
            "Content-Type": "application/sdp",
            "X-Agent-Native-Realtime-Capability": "capability-1",
            "X-Agent-Native-Realtime-Protocol": "live",
            "X-Agent-Native-Realtime-Model": "gpt-live-1",
          },
        }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      createRealtimeVoiceSession("offer-sdp", {
        browserTabId: "tab-1",
        preferences: {
          language: "auto",
          intelligence: "instant",
          voice: "marin",
          intelligenceChosen: true,
        },
        browserLanguages: ["en-US"],
      }),
    ).resolves.toBe("answer-sdp");
    await expect(
      createRealtimeVoiceSessionWithCapability("offer-sdp"),
    ).resolves.toEqual({
      sdp: "answer-sdp",
      capability: "capability-1",
      protocol: "live",
      model: "gpt-live-1",
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "/_agent-native/realtime-voice/session",
      expect.objectContaining({
        method: "POST",
        body: "offer-sdp",
        headers: {
          "Content-Type": "application/sdp",
          "X-Agent-Native-Browser-Tab": "tab-1",
          "X-Agent-Native-Realtime-Protocol": "realtime",
          "X-Agent-Native-Realtime-Language": "en",
          "X-Agent-Native-Realtime-Intelligence": "instant",
          "X-Agent-Native-Realtime-Voice": "marin",
        },
      }),
    );
    expect(JSON.stringify(fetchMock.mock.calls)).not.toContain(
      "OPENAI_API_KEY",
    );
  });

  it("lets the app default apply until the user picks a level", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response("answer-sdp", {
          status: 200,
          headers: {
            "X-Agent-Native-Realtime-Protocol": "live",
            "X-Agent-Native-Realtime-Intelligence": "balanced",
            "X-Agent-Native-Realtime-Priority-Tools":
              "edit-design, bad name,update-slide",
          },
        }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      createRealtimeVoiceSessionWithCapability("offer-sdp", {
        preferences: {
          language: "en",
          intelligence: "instant",
          voice: "marin",
          intelligenceChosen: false,
        },
      }),
    ).resolves.toEqual({
      sdp: "answer-sdp",
      protocol: "live",
      intelligence: "balanced",
      priorityToolNames: ["edit-design", "update-slide"],
    });
    const [, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(init.headers).not.toHaveProperty(
      "X-Agent-Native-Realtime-Intelligence",
    );
  });

  it("sends the level of preferences that do not say whether it was chosen", async () => {
    const fetchMock = vi.fn(async () => new Response("answer-sdp"));
    vi.stubGlobal("fetch", fetchMock);

    await createRealtimeVoiceSessionWithCapability("offer-sdp", {
      preferences: { language: "en", intelligence: "deep", voice: "marin" },
    });
    const [, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(init.headers).toMatchObject({
      "X-Agent-Native-Realtime-Intelligence": "deep",
    });
  });

  it("sends function calls to the authenticated Agent-Native tool bridge", async () => {
    const signal = new AbortController().signal;
    const fetchMock = vi.fn(async () =>
      Response.json({
        callId: "call-1",
        status: "completed",
        output: '{"ok":true}',
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      executeRealtimeVoiceTool({
        name: "navigate",
        args: { path: "/inbox" },
        callId: "call-1",
        sessionId: "session-1",
        browserTabId: "tab-1",
        capability: "capability-1",
        signal,
      }),
    ).resolves.toEqual({
      callId: "call-1",
      status: "completed",
      output: '{"ok":true}',
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "/_agent-native/realtime-voice/tool",
      expect.objectContaining({
        method: "POST",
        signal,
        headers: expect.objectContaining({
          "X-Agent-Native-Browser-Tab": "tab-1",
          "X-Agent-Native-Realtime-Capability": "capability-1",
        }),
        body: JSON.stringify({
          name: "navigate",
          args: { path: "/inbox" },
          callId: "call-1",
          sessionId: "session-1",
          browserTabId: "tab-1",
        }),
      }),
    );
  });
});

describe("Realtime voice dynamic tool manifests", () => {
  it("reads full tool manifests from session lifecycle events", () => {
    const tools = [realtimeTool("navigate"), realtimeTool("tool-search")];
    expect(
      extractRealtimeVoiceSessionTools({
        type: "session.created",
        session: { id: "session-1", tools },
      }),
    ).toEqual(tools);
    expect(
      extractRealtimeVoiceSessionTools({
        type: "session.updated",
        session: { tools },
      }),
    ).toEqual(tools);
    expect(
      extractRealtimeVoiceSessionTools({
        type: "session.started",
        session: { delegation: { responses: { tools } } },
      }),
    ).toEqual(tools);
    expect(
      extractRealtimeVoiceSessionTools({
        type: "response.done",
        response: {},
      }),
    ).toBeNull();
  });

  it("keeps pinned tools and newest discoveries when the manifest is full", () => {
    const pinned = [
      "navigate",
      "set-url-path",
      "set-search-params",
      "view-screen",
      "tool-search",
    ].map(realtimeTool);
    const current = [
      ...pinned,
      ...Array.from({ length: 27 }, (_, index) => realtimeTool(`old-${index}`)),
    ];

    const merged = mergeRealtimeVoiceToolManifest(current, [
      realtimeTool("open-dashboard"),
      realtimeTool("list-dashboards"),
    ]);
    const names = merged.map((tool) => tool.name);

    expect(merged).toHaveLength(32);
    expect(names.slice(0, 5)).toEqual(pinned.map((tool) => tool.name));
    expect(names).toContain("open-dashboard");
    expect(names).toContain("list-dashboards");
    expect(names).not.toContain("old-26");
  });

  it("keeps the app's edit tools when a discovery fills the manifest", () => {
    const current = [
      ...Array.from({ length: 31 }, (_, index) => realtimeTool(`old-${index}`)),
      realtimeTool("edit-design"),
    ];
    const discoveries = Array.from({ length: 8 }, (_, index) =>
      realtimeTool(`found-${index}`),
    );

    expect(
      mergeRealtimeVoiceToolManifest(current, discoveries).map(
        (tool) => tool.name,
      ),
    ).not.toContain("edit-design");
    const merged = mergeRealtimeVoiceToolManifest(
      current,
      discoveries,
      "live",
      ["edit-design"],
    ).map((tool) => tool.name);
    expect(merged[0]).toBe("edit-design");
    expect(merged).toContain("found-7");
  });

  it("keeps the session's app edit tools through a coordinator expansion", () => {
    const sent: Record<string, unknown>[] = [];
    const coordinator = createRealtimeVoiceToolManifestCoordinator((event) =>
      sent.push(event),
    );
    coordinator.setProtocol("live");
    coordinator.setPriorityToolNames(["update-slide"]);
    coordinator.setSessionTools([
      ...Array.from({ length: 31 }, (_, index) => realtimeTool(`old-${index}`)),
      realtimeTool("update-slide"),
    ]);
    coordinator.enqueue({
      callId: "call-search",
      status: "completed",
      output: "{}",
      expandedTools: [realtimeTool("web-search")],
    });

    const update = sent[0] as {
      session: { delegation: { responses: { tools: { name: string }[] } } };
    };
    const names = update.session.delegation.responses.tools.map(
      (tool) => tool.name,
    );
    expect(names.slice(0, 2)).toEqual(["web-search", "update-slide"]);
    expect(names).toHaveLength(32);
    // A strict schema would make the delegated model fill every optional field.
    expect(
      new Set(
        update.session.delegation.responses.tools.map(
          (tool) => (tool as { strict?: unknown }).strict,
        ),
      ),
    ).toEqual(new Set([false]));
  });

  it("packs dynamic schemas within the realtime session byte budget", () => {
    const largeTool = (name: string): RealtimeVoiceFunctionTool => ({
      ...realtimeTool(name),
      description: "x".repeat(25_000),
    });

    const merged = mergeRealtimeVoiceToolManifest(
      [],
      [largeTool("large-1"), largeTool("large-2"), largeTool("large-3")],
    );

    expect(merged.map((tool) => tool.name)).toEqual(["large-1", "large-2"]);
  });

  it("waits for session.updated before exposing discovered tools to the model", () => {
    const sent: Record<string, unknown>[] = [];
    const coordinator = createRealtimeVoiceToolManifestCoordinator((event) =>
      sent.push(event),
    );
    coordinator.setSessionTools([
      realtimeTool("navigate"),
      realtimeTool("tool-search"),
    ]);
    coordinator.enqueue({
      callId: "call-search",
      status: "completed",
      output: '{"matches":["open-dashboard"]}',
      expandedTools: [realtimeTool("open-dashboard")],
    });

    expect(sent.map((event) => event.type)).toEqual(["session.update"]);
    expect(sent[0]?.event_id).toBe("realtime_tool_manifest_1");
    const updateTools = (
      sent[0]?.session as { tools: RealtimeVoiceFunctionTool[] }
    ).tools;
    coordinator.setSessionTools([realtimeTool("navigate")]);
    expect(sent.map((event) => event.type)).toEqual(["session.update"]);

    coordinator.setSessionTools(updateTools);
    expect(sent.map((event) => event.type)).toEqual([
      "session.update",
      "conversation.item.create",
      "response.create",
    ]);
    const output = JSON.parse(
      String(
        (sent[1]?.item as { output?: unknown } | undefined)?.output ?? "{}",
      ),
    ) as Record<string, unknown>;
    expect(output.output).toBe('{"matches":["open-dashboard"]}');
    expect(output).not.toHaveProperty("expandedTools");
  });

  it("uses Responses event shapes for GPT-Live tool discovery", () => {
    const sent: Record<string, unknown>[] = [];
    const coordinator = createRealtimeVoiceToolManifestCoordinator((event) =>
      sent.push(event),
    );
    coordinator.setProtocol("live");
    coordinator.setSessionTools([realtimeTool("tool-search")]);
    coordinator.enqueue({
      callId: "call-live-search",
      status: "completed",
      output: "Found the dashboard tool.",
      expandedTools: [realtimeTool("open-dashboard")],
    });

    expect(sent[0]).toMatchObject({
      type: "session.update",
      session: {
        delegation: {
          responses: { tools: expect.any(Array), tool_choice: "auto" },
        },
      },
    });
    const updateTools = (
      sent[0]?.session as {
        delegation: { responses: { tools: RealtimeVoiceFunctionTool[] } };
      }
    ).delegation.responses.tools;
    coordinator.setSessionTools(updateTools);
    expect(sent.map((event) => event.type)).toEqual([
      "session.update",
      "response.item.create",
      "response.create",
    ]);
  });

  it("preserves the active session tools when resetting failed Live work", () => {
    const sent: Record<string, unknown>[] = [];
    const coordinator = createRealtimeVoiceToolManifestCoordinator((event) =>
      sent.push(event),
    );
    coordinator.setProtocol("live");
    coordinator.setSessionTools([realtimeTool("navigate")]);
    coordinator.reset({ preserveSessionTools: true });
    coordinator.setProtocol("live");
    coordinator.enqueue({
      callId: "call-live-after-failure",
      status: "completed",
      output: "Done",
      expandedTools: [realtimeTool("open-dashboard")],
    });

    expect(sent[0]).toMatchObject({
      type: "session.update",
      session: {
        delegation: {
          responses: {
            tools: [
              expect.objectContaining({ name: "navigate" }),
              expect.objectContaining({ name: "open-dashboard" }),
            ],
          },
        },
      },
    });
  });

  it("handles a rejected manifest update without failing the voice session", () => {
    const sent: Record<string, unknown>[] = [];
    const coordinator = createRealtimeVoiceToolManifestCoordinator((event) =>
      sent.push(event),
    );
    coordinator.setSessionTools([realtimeTool("tool-search")]);
    coordinator.enqueue({
      callId: "call-search",
      status: "completed",
      output: "Found open-dashboard",
      expandedTools: [realtimeTool("open-dashboard")],
    });

    expect(
      coordinator.handleError(
        "realtime_tool_manifest_1",
        "Invalid session tools",
      ),
    ).toBe(true);
    expect(sent.map((event) => event.type)).toEqual([
      "session.update",
      "conversation.item.create",
      "response.create",
    ]);
    const failure = JSON.parse(
      String((sent[1]?.item as { output: string }).output),
    ) as Record<string, unknown>;
    expect(failure.status).toBe("failed");
    expect(failure.output).toContain("Invalid session tools");
    expect(failure.output).toContain("Found open-dashboard");
    expect(coordinator.handleError("some_other_event", "unrelated")).toBe(
      false,
    );
  });

  it("serializes updates and falls back after a missing confirmation", () => {
    vi.useFakeTimers();
    const sent: Record<string, unknown>[] = [];
    const coordinator = createRealtimeVoiceToolManifestCoordinator(
      (event) => sent.push(event),
      1_000,
    );
    coordinator.setSessionTools([realtimeTool("tool-search")]);
    coordinator.enqueue({
      callId: "call-1",
      status: "completed",
      output: "first",
      expandedTools: [realtimeTool("first-tool")],
    });
    coordinator.enqueue({
      callId: "call-2",
      status: "completed",
      output: "second",
      expandedTools: [realtimeTool("second-tool")],
    });

    expect(sent.map((event) => event.type)).toEqual(["session.update"]);
    vi.advanceTimersByTime(1_000);
    expect(sent.map((event) => event.type)).toEqual([
      "session.update",
      "conversation.item.create",
      "response.create",
      "session.update",
    ]);
    expect(
      JSON.parse(String((sent[1]?.item as { output: string }).output)).status,
    ).toBe("failed");
    vi.advanceTimersByTime(1_000);
    expect(sent.map((event) => event.type)).toEqual([
      "session.update",
      "conversation.item.create",
      "response.create",
      "session.update",
      "conversation.item.create",
      "response.create",
    ]);
    expect(
      JSON.parse(String((sent[4]?.item as { output: string }).output)).status,
    ).toBe("failed");
  });
});

describe("extractRealtimeVoiceFunctionCalls", () => {
  it("returns a function call as soon as its final arguments arrive", () => {
    expect(
      extractRealtimeVoiceFunctionCalls({
        type: "response.function_call_arguments.done",
        name: "navigate",
        call_id: "call-1",
        arguments: '{"path":"/inbox"}',
      }),
    ).toEqual([
      {
        name: "navigate",
        callId: "call-1",
        argumentsText: '{"path":"/inbox"}',
      },
    ]);
  });

  it("falls back to completed function items on response.done", () => {
    expect(
      extractRealtimeVoiceFunctionCalls({
        type: "response.done",
        response: {
          status: "completed",
          output: [
            { type: "message", role: "assistant" },
            {
              type: "function_call",
              name: "view-screen",
              call_id: "call-2",
              arguments: "{}",
            },
          ],
        },
      }),
    ).toEqual([
      {
        name: "view-screen",
        callId: "call-2",
        argumentsText: "{}",
      },
    ]);
  });

  it("accepts a completed function output item as a provider fallback", () => {
    expect(
      extractRealtimeVoiceFunctionCalls({
        type: "response.output_item.done",
        item: {
          type: "function_call",
          name: "navigate",
          call_id: "call-output-item",
          arguments: '{"path":"/todos"}',
        },
      }),
    ).toEqual([
      {
        name: "navigate",
        callId: "call-output-item",
        argumentsText: '{"path":"/todos"}',
      },
    ]);
  });

  it("unwraps GPT-Live Responses function output items", () => {
    expect(
      extractRealtimeVoiceFunctionCalls({
        type: "response.event",
        event: {
          type: "response.output_item.done",
          item: {
            type: "function_call",
            name: "navigate",
            call_id: "call-live-output",
            arguments: '{"path":"/home"}',
          },
        },
      }),
    ).toEqual([
      {
        name: "navigate",
        callId: "call-live-output",
        argumentsText: '{"path":"/home"}',
      },
    ]);
    expect(
      extractRealtimeVoiceFunctionCalls({
        type: "response.event",
        event: {
          type: "response.function_call_arguments.done",
          name: "navigate",
          call_id: "call-live-output",
          arguments: "{}",
        },
      }),
    ).toEqual([]);
  });

  it("ignores function items from failed or cancelled responses", () => {
    const output = [
      {
        type: "function_call",
        name: "navigate",
        call_id: "call-3",
        arguments: "{}",
      },
    ];
    expect(
      extractRealtimeVoiceFunctionCalls({
        type: "response.done",
        response: { status: "failed", output },
      }),
    ).toEqual([]);
    expect(
      extractRealtimeVoiceFunctionCalls({
        type: "response.done",
        response: { status: "cancelled", output },
      }),
    ).toEqual([]);
  });
});

describe("extractCompletedRealtimeVoiceTranscript", () => {
  it("accepts completed user and assistant transcripts with stable provider ids", () => {
    expect(
      extractCompletedRealtimeVoiceTranscript({
        type: "conversation.item.input_audio_transcription.completed",
        transcript: "  Find the latest report.  ",
        item_id: "item-1",
      }),
    ).toEqual({
      role: "user",
      text: "Find the latest report.",
      providerId: "item-1",
    });

    expect(
      extractCompletedRealtimeVoiceTranscript({
        type: "response.output_audio_transcript.done",
        transcript: "I found it.",
        response_id: "response-1",
      }),
    ).toEqual({
      role: "assistant",
      text: "I found it.",
      providerId: "response-1",
    });
  });

  it("ignores transcript deltas, unrelated events, and empty completed text", () => {
    expect(
      extractCompletedRealtimeVoiceTranscript({
        type: "response.output_audio_transcript.delta",
        transcript: "partial",
      }),
    ).toBeNull();
    expect(
      extractCompletedRealtimeVoiceTranscript({
        type: "response.output_audio_transcript.done",
        transcript: "   ",
      }),
    ).toBeNull();
  });
});

describe("Realtime voice startup and transcript ordering", () => {
  it("requests one brief uncapped greeting when the live session starts", () => {
    expect(createRealtimeVoiceGreetingEvent()).toEqual({
      type: "response.create",
      response: {
        output_modalities: ["audio"],
        instructions:
          'Say exactly: "How can I help you?" Do not add anything else.',
      },
    });
  });

  it("starts the greeting exactly once across duplicate session lifecycle events", () => {
    const send = vi.fn();
    const greeting = createRealtimeVoiceGreetingStarter(send);

    expect(greeting.start()).toBe(true);
    expect(greeting.start()).toBe(false);
    expect(send).toHaveBeenCalledOnce();

    greeting.reset();
    expect(greeting.start()).toBe(true);
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("waits for GPT-Live to acknowledge the greeting instructions", () => {
    const send = vi.fn();
    const greeting = createRealtimeVoiceGreetingStarter(send, "live");

    expect(greeting.start()).toBe(true);
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "session.instructions.append",
        event_id: "realtime_voice_greeting_instructions",
      }),
    );
    greeting.handleEvent({
      type: "session.instructions.appended",
      client_event_id: "realtime_voice_greeting_instructions",
    });
    expect(send).toHaveBeenLastCalledWith(
      expect.objectContaining({
        type: "session.commentary.append",
        delegation_id: null,
      }),
    );
    greeting.handleEvent({
      type: "session.instructions.appended",
      client_event_id: "realtime_voice_greeting_instructions",
    });
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("queues response requests behind the active response and retries a rejected request", () => {
    const sent: Record<string, unknown>[] = [];
    const coordinator = createRealtimeVoiceResponseCoordinator((event) =>
      sent.push(event),
    );

    coordinator.request();
    coordinator.handleEvent({
      type: "response.created",
      response: { id: "resp-active" },
    });
    coordinator.request();
    expect(sent).toHaveLength(1);

    expect(
      coordinator.handleError(
        "Conversation already has an active response in progress: resp-active",
      ),
    ).toBe(true);
    coordinator.handleEvent({
      type: "response.done",
      response: { id: "resp-active", status: "completed" },
    });

    expect(sent).toHaveLength(2);
    expect(sent[1]).toEqual({ type: "response.create" });
  });

  it("drops queued work after a failed response so the next turn can start", () => {
    const sent: Record<string, unknown>[] = [];
    const coordinator = createRealtimeVoiceResponseCoordinator((event) =>
      sent.push(event),
    );

    coordinator.request();
    coordinator.handleEvent({ type: "response.created" });
    coordinator.request();
    coordinator.handleEvent({
      type: "response.done",
      response: { status: "failed" },
    });

    expect(sent).toHaveLength(1);
    coordinator.request();
    expect(sent).toHaveLength(2);
  });

  it("drops queued work after a failed GPT-Live completed response", () => {
    const sent: Record<string, unknown>[] = [];
    const coordinator = createRealtimeVoiceResponseCoordinator((event) =>
      sent.push(event),
    );

    coordinator.request();
    coordinator.handleEvent({ type: "response.created" });
    coordinator.request();
    coordinator.handleEvent({
      type: "response.completed",
      response: { status: "failed" },
    });

    expect(sent).toHaveLength(1);
    coordinator.request();
    expect(sent).toHaveLength(2);
  });

  it("ignores unrelated realtime errors", () => {
    const coordinator = createRealtimeVoiceResponseCoordinator(vi.fn());

    expect(coordinator.handleError("The microphone was disconnected.")).toBe(
      false,
    );
  });

  it("publishes in conversation order when user ASR finishes after the assistant", () => {
    const published: Array<{ role: string; text: string }> = [];
    const sequencer = createRealtimeVoiceTranscriptSequencer((transcript) => {
      published.push(transcript);
    });

    sequencer.handle({
      type: "conversation.item.added",
      item: { id: "user-1", type: "message", role: "user" },
    });
    sequencer.handle({
      type: "conversation.item.added",
      item: { id: "assistant-1", type: "message", role: "assistant" },
    });
    sequencer.handle({
      type: "response.output_audio_transcript.done",
      item_id: "assistant-1",
      response_id: "response-1",
      transcript: "I can help with that.",
    });

    expect(published).toEqual([]);

    sequencer.handle({
      type: "conversation.item.input_audio_transcription.completed",
      item_id: "user-1",
      transcript: "Can you help me?",
    });

    expect(published).toEqual([
      expect.objectContaining({ role: "user", text: "Can you help me?" }),
      expect.objectContaining({
        role: "assistant",
        text: "I can help with that.",
      }),
    ]);
  });

  it("does not deadlock later turns when input transcription fails", () => {
    const published: Array<{ role: string; text: string }> = [];
    const sequencer = createRealtimeVoiceTranscriptSequencer((transcript) => {
      published.push(transcript);
    });

    sequencer.handle({
      type: "conversation.item.created",
      item: { id: "user-1", type: "message", role: "user" },
    });
    sequencer.handle({
      type: "conversation.item.created",
      item: { id: "assistant-1", type: "message", role: "assistant" },
    });
    sequencer.handle({
      type: "response.output_audio_transcript.done",
      item_id: "assistant-1",
      transcript: "Still here.",
    });
    sequencer.handle({
      type: "conversation.item.input_audio_transcription.failed",
      item_id: "user-1",
    });

    expect(published).toEqual([
      expect.objectContaining({ role: "assistant", text: "Still here." }),
    ]);
  });

  it("preserves queued transcripts while resetting failed work", () => {
    const published: Array<{ role: string; text: string }> = [];
    const sequencer = createRealtimeVoiceTranscriptSequencer((transcript) => {
      published.push(transcript);
    });

    sequencer.handle({
      type: "conversation.item.added",
      item: { id: "user-1", type: "message", role: "user" },
    });
    sequencer.handle({
      type: "conversation.item.added",
      item: { id: "assistant-1", type: "message", role: "assistant" },
    });
    sequencer.handle({
      type: "response.output_audio_transcript.done",
      item_id: "assistant-1",
      transcript: "Confirmed before failure.",
    });

    sequencer.reset({ preserveQueuedTranscripts: true });
    sequencer.handle({
      type: "conversation.item.input_audio_transcription.completed",
      item_id: "user-1",
      transcript: "Recovered question.",
    });

    expect(published.map(({ text }) => text)).toEqual([
      "Recovered question.",
      "Confirmed before failure.",
    ]);
  });

  it("matches legacy completions without item_id to a reserved role slot", () => {
    const published: Array<{ role: string; text: string }> = [];
    const sequencer = createRealtimeVoiceTranscriptSequencer((transcript) => {
      published.push(transcript);
    });

    sequencer.handle({
      type: "conversation.item.added",
      item: { id: "user-1", type: "message", role: "user" },
    });
    sequencer.handle({
      type: "conversation.item.added",
      item: { id: "assistant-1", type: "message", role: "assistant" },
    });
    sequencer.handle({
      type: "response.output_audio_transcript.done",
      response_id: "response-1",
      transcript: "First answer.",
    });
    sequencer.handle({
      type: "conversation.item.input_audio_transcription.completed",
      item_id: "user-1",
      transcript: "First question.",
    });
    sequencer.handle({
      type: "conversation.item.added",
      item: { id: "assistant-2", type: "message", role: "assistant" },
    });
    sequencer.handle({
      type: "response.output_audio_transcript.done",
      item_id: "assistant-2",
      transcript: "Second answer.",
    });

    expect(published.map(({ text }) => text)).toEqual([
      "First question.",
      "First answer.",
      "Second answer.",
    ]);
  });

  it("ignores duplicate completion events and releases interrupted output", () => {
    const published: Array<{ role: string; text: string }> = [];
    const sequencer = createRealtimeVoiceTranscriptSequencer((transcript) => {
      published.push(transcript);
    });

    sequencer.handle({
      type: "conversation.item.added",
      item: { id: "assistant-1", type: "message", role: "assistant" },
    });
    const completed = {
      type: "response.output_audio_transcript.done",
      item_id: "assistant-1",
      transcript: "Only once.",
    };
    sequencer.handle(completed);
    sequencer.handle(completed);
    sequencer.handle({
      type: "conversation.item.added",
      item: { id: "assistant-interrupted", type: "message", role: "assistant" },
    });
    sequencer.handle({
      type: "response.done",
      response: {
        status: "cancelled",
        output: [{ id: "assistant-interrupted", type: "message" }],
      },
    });
    sequencer.handle({
      type: "conversation.item.added",
      item: { id: "assistant-2", type: "message", role: "assistant" },
    });
    sequencer.handle({
      type: "response.output_audio_transcript.done",
      item_id: "assistant-2",
      transcript: "After interruption.",
    });

    expect(published.map(({ text }) => text)).toEqual([
      "Only once.",
      "After interruption.",
    ]);
  });

  // GPT-Live transcript deltas carry an id and their place on the session
  // timeline; the SDK's grouper turns them into speaker turns.
  let liveEventId = 0;
  const liveDelta = (
    role: "user" | "assistant",
    delta: string,
    start_ms: number,
    end_ms: number,
  ) => ({
    type:
      role === "user"
        ? "session.input_transcript.delta"
        : "session.output_transcript.delta",
    event_id: `live-event-${++liveEventId}`,
    delta,
    start_ms,
    end_ms,
  });

  it("repairs spoken punctuation without changing decimal values or hostnames", () => {
    const texts: string[] = [];
    const seq = createRealtimeVoiceTranscriptSequencer((t) =>
      texts.push(t.text),
    );
    seq.handle(
      liveDelta(
        "user",
        "Three , five , eight . Visit example.Com for 3.5",
        0,
        1000,
      ),
    );
    seq.handle(
      liveDelta("assistant", "Working now.Done.February: testing.", 1700, 3100),
    );
    seq.handle({ type: "session.closed" });
    expect(texts).toEqual([
      "Three, five, eight. Visit example.Com for 3.5",
      "Working now. Done. February: testing.",
    ]);
  });

  it("orders GPT-Live turns by speaker", () => {
    const published: Array<{ role: string; text: string }> = [];
    const sequencer = createRealtimeVoiceTranscriptSequencer((transcript) => {
      published.push(transcript);
    });

    sequencer.handle(liveDelta("user", "Can you help ", 0, 400));
    sequencer.handle(liveDelta("user", "me?", 400, 500));
    sequencer.handle(liveDelta("assistant", "Absolutely.", 1_100, 1_900));
    sequencer.handle(liveDelta("user", "Next question.", 3_000, 3_400));
    sequencer.handle(liveDelta("assistant", "Next answer.", 4_000, 4_500));
    sequencer.handle({ type: "session.closed" });

    expect(published).toEqual([
      { role: "user", text: "Can you help me?" },
      { role: "assistant", text: "Absolutely." },
      { role: "user", text: "Next question." },
      { role: "assistant", text: "Next answer." },
    ]);
  });

  it("keeps a GPT-Live reply spoken with pauses as one message", () => {
    const published: Array<{ role: string; text: string }> = [];
    const sequencer = createRealtimeVoiceTranscriptSequencer((transcript) => {
      published.push(transcript);
    });

    sequencer.handle(
      liveDelta("assistant", "I found a solid overview. ", 0, 1_000),
    );
    sequencer.handle(
      liveDelta(
        "assistant",
        "They explain the meaning of life, ",
        2_000,
        3_000,
      ),
    );
    sequencer.handle(
      liveDelta("assistant", "and meaning in life.", 4_500, 5_500),
    );
    sequencer.handle({ type: "session.closed" });

    expect(published).toEqual([
      {
        role: "assistant",
        text: "I found a solid overview. They explain the meaning of life, and meaning in life.",
      },
    ]);
  });

  it("starts a new GPT-Live message after the assistant goes quiet", () => {
    const published: Array<{ role: string; text: string }> = [];
    const sequencer = createRealtimeVoiceTranscriptSequencer((transcript) => {
      published.push(transcript);
    });

    sequencer.handle(liveDelta("assistant", "On it, looking it ", 0, 400));
    sequencer.handle(liveDelta("assistant", "up.", 400, 600));
    // A tool runs in the silence before the answer.
    sequencer.handle(
      liveDelta("assistant", "Here is what I found.", 6_000, 7_000),
    );
    sequencer.handle({ type: "session.closed" });

    expect(published).toEqual([
      { role: "assistant", text: "On it, looking it up." },
      { role: "assistant", text: "Here is what I found." },
    ]);
  });

  it("discards unconfirmed GPT-Live transcripts on reset", () => {
    const published: Array<{ role: string; text: string }> = [];
    const sequencer = createRealtimeVoiceTranscriptSequencer((transcript) => {
      published.push(transcript);
    });

    sequencer.handle(liveDelta("assistant", "Possibly incomplete.", 0, 500));
    sequencer.reset();
    sequencer.flush();

    expect(published).toEqual([]);
  });

  it("rejects a GPT-Live transcript delta without its timing", () => {
    const sequencer = createRealtimeVoiceTranscriptSequencer(() => undefined);

    expect(() =>
      sequencer.handle({
        type: "session.output_transcript.delta",
        event_id: "untimed",
        delta: "Hello",
      }),
    ).toThrow(/timing/);
  });
});

describe("Realtime voice transcript streaming", () => {
  type Update = { role: string; text: string; providerId?: string };
  function streamingSequencer() {
    const streamed: Update[] = [];
    const published: Update[] = [];
    const sequencer = createRealtimeVoiceTranscriptSequencer(
      (transcript) => published.push(transcript),
      (transcript) => streamed.push(transcript),
    );
    return { sequencer, streamed, published };
  }

  it("streams each turn under the id its final transcript keeps", () => {
    const { sequencer, streamed, published } = streamingSequencer();
    sequencer.handle({
      type: "conversation.item.added",
      item: { id: "user-1", type: "message", role: "user" },
    });
    sequencer.handle({
      type: "conversation.item.input_audio_transcription.delta",
      item_id: "user-1",
      delta: "Make the ",
    });
    sequencer.handle({
      type: "conversation.item.input_audio_transcription.delta",
      item_id: "user-1",
      delta: "header blue",
    });
    sequencer.handle({
      type: "conversation.item.input_audio_transcription.completed",
      item_id: "user-1",
      transcript: "Make the header blue.",
    });

    expect(streamed).toEqual([
      { role: "user", text: "Make the", providerId: "user-1" },
      { role: "user", text: "Make the header blue", providerId: "user-1" },
    ]);
    expect(published).toEqual([
      { role: "user", text: "Make the header blue.", providerId: "user-1" },
    ]);
  });

  it("holds a reply until the question it answers has appeared", () => {
    const { sequencer, streamed } = streamingSequencer();
    sequencer.handle({
      type: "conversation.item.added",
      item: { id: "user-1", type: "message", role: "user" },
    });
    sequencer.handle({
      type: "conversation.item.added",
      item: { id: "assistant-1", type: "message", role: "assistant" },
    });
    sequencer.handle({
      type: "response.output_audio_transcript.delta",
      item_id: "assistant-1",
      delta: "Sure.",
    });
    expect(streamed).toEqual([]);

    sequencer.handle({
      type: "conversation.item.input_audio_transcription.delta",
      item_id: "user-1",
      delta: "Can you help?",
    });
    expect(streamed.map(({ role }) => role)).toEqual(["user", "assistant"]);
  });

  it("finalizes a streamed turn that never completed when the session flushes", () => {
    const { sequencer, published } = streamingSequencer();
    sequencer.handle({
      type: "response.output_audio_transcript.delta",
      item_id: "assistant-1",
      delta: "Cut off mid",
    });
    sequencer.flush();

    expect(published).toEqual([
      { role: "assistant", text: "Cut off mid", providerId: "assistant-1" },
    ]);
  });

  it("streams GPT-Live turns under the id their final transcript keeps", () => {
    const { sequencer, streamed, published } = streamingSequencer();
    for (const [index, [delta, start_ms, end_ms]] of (
      [
        ["Hello ", 0, 200],
        ["there", 200, 400],
      ] as const
    ).entries()) {
      sequencer.handle({
        type: "session.input_transcript.delta",
        event_id: `stream-${index}`,
        delta,
        start_ms,
        end_ms,
      });
    }
    sequencer.handle({ type: "session.closed" });

    const [id] = published.map(({ providerId }) => providerId);
    expect(streamed).toEqual([
      { role: "user", text: "Hello", providerId: id },
      { role: "user", text: "Hello there", providerId: id },
    ]);
    expect(published).toEqual([
      { role: "user", text: "Hello there", providerId: id },
    ]);
  });
});

describe("shouldRestoreRealtimeVoiceTranscriptThread", () => {
  it("restores the captured transcript when it remains active or chat has no active thread", () => {
    expect(
      shouldRestoreRealtimeVoiceTranscriptThread(
        "voice-thread",
        "voice-thread",
      ),
    ).toBe(true);
    expect(
      shouldRestoreRealtimeVoiceTranscriptThread("voice-thread", undefined),
    ).toBe(true);
  });

  it("does not restore over a thread selected while voice mode was active", () => {
    expect(
      shouldRestoreRealtimeVoiceTranscriptThread(
        "voice-thread",
        "other-thread",
      ),
    ).toBe(false);
    expect(
      shouldRestoreRealtimeVoiceTranscriptThread(undefined, "other-thread"),
    ).toBe(false);
  });

  it("recognizes the authoritative missing-provider response", () => {
    expect(isRealtimeVoiceSetupRequiredError({ status: 409 })).toBe(true);
    expect(isRealtimeVoiceSetupRequiredError({ status: 400 })).toBe(false);
    expect(isRealtimeVoiceSetupRequiredError(new Error("offline"))).toBe(false);
  });
});
