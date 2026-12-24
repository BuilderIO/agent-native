import assert from "node:assert/strict";
import test from "node:test";

import { report } from "./keep-warm-pagerduty.mjs";

const prefix = "agent-native-production-health";
const ok = { slides: null, clips: null };
const pressure = { slides: null, clips: "Database pressure" };
const outage = { ...pressure, slides: "Page failed" };
type State = Awaited<ReturnType<typeof report>>["state"];

function fixture() {
  let state: State = {};
  const calls: string[] = [];
  return async (
    samples: Record<string, string | null>,
    scheduled = true,
    reject = "",
  ) => {
    calls.length = 0;
    const result = await report(
      samples,
      state,
      scheduled,
      async ({
        key,
        action,
        site,
      }: {
        key: string;
        action: string;
        site: string;
      }) => {
        calls.push(action + " " + key);
        if (reject === site) throw new Error("unavailable");
      },
    );
    state = result.state;
    return { calls: [...calls], errors: result.errors };
  };
}

test("an ongoing Clips warning cannot confirm or swallow a Slides outage or prevent its recovery", async () => {
  const tick = fixture();
  await tick(ok);
  await tick(ok);
  assert.deepEqual((await tick(pressure)).calls, []);
  const clips = "trigger " + prefix + ":clips";
  assert.deepEqual((await tick(pressure)).calls, [clips]);
  assert.deepEqual((await tick(outage)).calls, [clips]);
  assert.deepEqual((await tick(outage)).calls, [
    "trigger " + prefix + ":slides",
    clips,
  ]);
  assert.deepEqual((await tick(pressure)).calls, [clips]);
  assert.deepEqual((await tick(pressure)).calls, [
    "resolve " + prefix + ":slides",
    clips,
  ]);
  assert.deepEqual((await tick(pressure)).calls, [clips]);
});

test("unknown history pages immediately, unresolved delivery retries and never blocks the next site", async () => {
  const tick = fixture();
  const result = await tick(outage, true, "slides");
  assert.deepEqual(result.errors, ["slides"]);
  assert.equal(result.calls.length, 2);
  assert.equal((await tick(outage)).calls.length, 2);
  await tick(ok);
  assert.deepEqual((await tick(ok, true, "clips")).errors, ["clips"]);
  assert.deepEqual((await tick(ok)).calls, ["resolve " + prefix + ":clips"]);
});

test("manual success cannot resolve, manual failure interrupts recovery, legacy key only resolves", async () => {
  const tick = fixture();
  assert.deepEqual(
    (await tick({ legacy: "failed", ...outage })).calls.length,
    2,
  );
  await tick(ok);
  assert.deepEqual((await tick(ok, false)).calls, []);
  assert.equal((await tick(outage, false)).calls.length, 2);
  assert.deepEqual((await tick({ legacy: null, ...ok })).calls, []);
  assert.deepEqual((await tick({ legacy: null, ...ok })).calls, [
    "resolve " + prefix,
    "resolve " + prefix + ":slides",
    "resolve " + prefix + ":clips",
  ]);
});

test("a failed audit cannot resolve an app omitted from its output", async () => {
  const tick = fixture();
  await tick(outage);
  assert.deepEqual((await tick({ audit: "incomplete" })).calls, [
    "trigger " + prefix + ":audit",
  ]);
  assert.deepEqual((await tick({ audit: null, ...ok })).calls, []);
});
