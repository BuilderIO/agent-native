// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const missing = () => Response.json({ chatEligible: false });
const configured = () => Response.json({ chatEligible: true });
const unreadable = () => new Response("Unavailable", { status: 503 });

let answer: () => Response;
let statusChecks = 0;
let readiness: typeof import("./agent-engine-readiness.js");
let sessions: typeof import("./session-identity.js");

beforeEach(async () => {
  vi.resetModules();
  statusChecks = 0;
  vi.stubGlobal("fetch", async () => {
    statusChecks += 1;
    return answer();
  });
  readiness = await import("./agent-engine-readiness.js");
  sessions = await import("./session-identity.js");
});

afterEach(() => {
  readiness.resetAgentEngineReadinessForTests();
  vi.unstubAllGlobals();
});

function signIn(user: string) {
  sessions.recordSessionIdentity(
    user,
    `org-${user}`,
    `actor-${user}`,
    `${user}@example.test`,
  );
}

it("keeps a confirmed missing answer when the session is first identified", async () => {
  answer = missing;
  await expect(readiness.ensureAgentEngineReadiness()).resolves.toBe("missing");

  signIn("a");
  expect(readiness.getAgentEngineReadiness()).toBe("missing");
  expect(readiness.getAgentEngineSetupHint()).toBe(true);

  answer = unreadable;
  await expect(
    readiness.ensureAgentEngineReadiness({ fresh: true }),
  ).resolves.toBe("unavailable");
  expect(readiness.getAgentEngineSetupHint()).toBe(true);
});

it("drops the answer when the session changed before it was first identified", async () => {
  answer = missing;
  await readiness.ensureAgentEngineReadiness();

  sessions.announceSessionInvalidated();
  signIn("b");
  expect(readiness.getAgentEngineReadiness()).toBe("unknown");
  expect(readiness.getAgentEngineSetupHint()).toBe(false);
});

it("probes mounted composers again as soon as the session changes", async () => {
  signIn("a");
  answer = missing;
  const onChange = vi.fn();
  const unsubscribe = readiness.subscribeAgentEngineReadiness(onChange);
  await readiness.ensureAgentEngineReadiness();

  answer = configured;
  const probes = statusChecks;
  signIn("b");
  expect(readiness.getAgentEngineReadiness()).toBe("unknown");
  await vi.waitFor(() =>
    expect(readiness.getAgentEngineReadiness()).toBe("configured"),
  );
  expect(statusChecks).toBe(probes + 1);
  unsubscribe();
});
