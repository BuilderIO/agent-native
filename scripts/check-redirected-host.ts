import path from "node:path";
import { pathToFileURL } from "node:url";

const TIMEOUT_MS = 30_000;
const ATTEMPTS = 3;
const RETRY_MS = 2_000;
const PAGE_PATHS = ["/", "/inbox"];
const HEALTH_PATH = "/_agent-native/health";

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

function isRedirect(response: Response): boolean {
  return response.status >= 300 && response.status < 400;
}

async function request(
  url: string,
  fetchImpl: Fetch,
  retryDelayMs: number,
): Promise<Response> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      const response = await fetchImpl(url, {
        redirect: "manual",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (response.status < 500 || attempt === ATTEMPTS) return response;
      await response.body?.cancel();
    } catch (error) {
      if (attempt === ATTEMPTS) throw error;
    }
    await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
  }
}

export async function redirectedHostFailures(
  host: string,
  redirectsTo: string,
  fetchImpl: Fetch = fetch,
  { retryDelayMs = RETRY_MS } = {},
): Promise<string[]> {
  const failures: string[] = [];
  const target = redirectsTo.replace(/\/+$/, "");

  for (const pathname of PAGE_PATHS) {
    const pathAndQuery = `${pathname}?redirect-check=${Date.now()}`;
    const response = await request(
      `https://${host}${pathAndQuery}`,
      fetchImpl,
      retryDelayMs,
    );
    await response.body?.cancel();
    const location = response.headers.get("location");
    const expected = `${target}${pathAndQuery}`;
    if (!isRedirect(response) || location !== expected) {
      failures.push(
        `${pathname} returned HTTP ${response.status} with location ${location ?? "(none)"}; expected a redirect to ${expected}`,
      );
    }
  }

  const health = await request(
    `https://${host}${HEALTH_PATH}`,
    fetchImpl,
    retryDelayMs,
  );
  if (health.status !== 200) {
    await health.body?.cancel();
    failures.push(
      `${HEALTH_PATH} returned HTTP ${health.status}; framework routes must stay on ${host}`,
    );
    return failures;
  }
  const text = await health.text();
  let baseUrlHost: unknown;
  try {
    baseUrlHost = JSON.parse(text)?.auth?.baseUrlHost;
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    failures.push(`${HEALTH_PATH} returned a non-JSON body`);
    return failures;
  }
  if (baseUrlHost !== host) {
    failures.push(
      `${HEALTH_PATH} reports base URL host ${String(baseUrlHost)}; expected ${host}`,
    );
  }
  return failures;
}

function argumentValue(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index === -1 ? undefined : process.argv[index + 1];
}

async function main(): Promise<void> {
  const host = argumentValue("--host");
  const redirectsTo = argumentValue("--redirects-to");
  if (!host || !redirectsTo) {
    throw new Error(
      "Usage: check-redirected-host.ts --host <host> --redirects-to <url>",
    );
  }
  const failures = await redirectedHostFailures(host, redirectsTo);
  if (failures.length > 0) {
    throw new Error(
      `${host} no longer matches its configured redirect:\n${failures.map((failure) => `  - ${failure}`).join("\n")}`,
    );
  }
  console.log(
    `${host} sends pages to ${redirectsTo} and still serves its own framework routes.`,
  );
}

if (
  process.argv[1] &&
  pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url
) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
