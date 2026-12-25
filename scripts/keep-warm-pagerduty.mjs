import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const prefix = "agent-native-production-health";

// Only scheduled samples confirm recovery. If history was lost, page on
// failure and reconcile possibly open incidents after two clean samples.
export async function report(samples, previous, scheduled, send) {
  const state = { ...previous };
  const errors = [];
  for (const [site, problem] of Object.entries(samples)) {
    const last = previous?.[site];
    const failed = Boolean(problem);
    const key = site === "legacy" ? prefix : prefix + ":" + site;
    const current = (state[site] = {
      failed: scheduled ? failed : (last?.failed ?? null),
      open: last?.open ?? true,
    });
    let action;
    if (failed) {
      // A manual failure also interrupts a clean recovery sequence.
      if (!scheduled) current.failed = null;
      if (site !== "legacy" && (!scheduled || last?.failed !== false)) {
        action = "trigger";
      }
    } else if (scheduled && last?.failed === false && current.open) {
      action = "resolve";
    }
    if (!action) continue;
    try {
      await send({ site, key, action, problem });
      current.open = failed;
    } catch {
      // A lost response might still have reached the integration.
      current.open = true;
      errors.push(site);
    }
  }
  return { state, errors };
}

function read(path) {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return null;
  }
}

async function main() {
  const env = process.env;
  const dir = env.REPORT_DIR;
  const samples = read(dir + "/sites.json") ?? {};
  const previous = read(dir + "/previous/pagerduty.json");
  const failed = env.HEALTH_OUTCOME !== "success";
  const missing = !Object.keys(samples).length;
  const unexplained = failed && !Object.values(samples).some(Boolean);
  samples.audit = missing || unexplained ? "Health audit incomplete" : null;
  // Reconcile the old shared key once all sites have recovered.
  samples.legacy = failed || missing ? "Audit failing" : null;
  if (!previous)
    console.warn(
      "::warning::No per-site paging history. Paging failures immediately.",
    );
  const { state, errors } = await report(
    samples,
    previous,
    env.GITHUB_EVENT_NAME === "schedule",
    async ({ site, key, action, problem }) => {
      if (!env.PAGERDUTY_ROUTING_KEY) throw new Error("Missing routing key");
      const response = await fetch("https://events.pagerduty.com/v2/enqueue", {
        method: "POST",
        redirect: "error",
        signal: AbortSignal.timeout(10000),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          routing_key: env.PAGERDUTY_ROUTING_KEY,
          event_action: action,
          dedup_key: key,
          payload: {
            summary:
              "Agent-Native " + site + ": " + (problem || "health recovered"),
            source: env.GITHUB_REPOSITORY,
            severity: failed && problem ? "critical" : "info",
            custom_details: { run_url: env.RUN_URL },
          },
        }),
      });
      if (!response.ok || (await response.json()).status !== "success")
        throw new Error("Delivery failed");
      console.log("PagerDuty accepted", action, site);
    },
  );
  writeFileSync(dir + "/pagerduty.json", JSON.stringify(state));
  if (errors.length)
    throw new Error("PagerDuty delivery failed for " + errors.join(", "));
  if (missing) throw new Error("Missing health samples");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await main();
