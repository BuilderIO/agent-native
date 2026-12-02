// @vitest-environment happy-dom

import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const frameWindow = {};
  const frame = { contentWindow: frameWindow };
  return {
    frame,
    frameWindow,
    post: vi.fn(() => true),
  };
});

vi.mock("../interact-capture-frames", () => ({
  interactFrameForScreen: () => mocks.frame,
  postToInteractFrame: mocks.post,
  interactFrameForMessage: (event: { source: unknown; origin: string }) =>
    event.source === mocks.frameWindow && event.origin === "https://app.test"
      ? mocks.frame
      : null,
}));

import {
  useInteractSourceFiles,
  type InteractSourceFiles,
} from "./use-interact-source-files";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const MAP = {
  mapUrl: "https://app.test/app/home.tsx",
  sources: ["/app/home.tsx"],
  sourcesContent: ["export default 1;"],
};

let state: InteractSourceFiles;
function Harness() {
  state = useInteractSourceFiles({ open: true, screenId: "s1" }).state;
  return null;
}

let root: ReturnType<typeof createRoot>;
beforeEach(async () => {
  vi.clearAllMocks();
  root = createRoot(document.body.appendChild(document.createElement("div")));
  await act(async () => root.render(<Harness />));
});
afterEach(async () => {
  await act(async () => root.unmount());
});

function requestId(): number {
  const calls = mocks.post.mock.calls as unknown as Array<
    [unknown, { requestId: number }]
  >;
  const last = calls[calls.length - 1];
  if (!last) throw new Error("no request was sent");
  return last[1].requestId;
}

async function reply(
  overrides: { source?: unknown; origin?: string; requestId?: number } = {},
  body: Record<string, unknown> = { maps: [MAP], failed: 0 },
) {
  await act(async () => {
    window.dispatchEvent(
      new MessageEvent("message", {
        source: (overrides.source ?? mocks.frameWindow) as Window,
        origin: overrides.origin ?? "https://app.test",
        data: {
          type: "agent-native:source-files",
          requestId: overrides.requestId ?? requestId(),
          ...body,
        },
      }),
    );
  });
}

describe("useInteractSourceFiles", () => {
  it("loads the files from the frame's reply", async () => {
    expect(state.status).toBe("loading");
    await reply();
    expect(state).toMatchObject({
      status: "ready",
      failed: 0,
      files: [{ path: "app/home.tsx", content: "export default 1;" }],
    });
  });

  it("ignores a reply from another window, another origin or an old request", async () => {
    await reply({ source: {} });
    await reply({ origin: "https://evil.test" });
    await reply({ requestId: requestId() - 1 });
    expect(state.status).toBe("loading");
  });

  it("counts a malformed map as failed instead of dropping it silently", async () => {
    await reply({}, { maps: [MAP, { mapUrl: 1 }], failed: 2 });
    expect(state).toMatchObject({ status: "ready", failed: 3 });
  });
});
