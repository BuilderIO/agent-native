import { retryInfraOnce } from "./retry-infra.ts";
import { CouldNotRun } from "./run-outcomes.ts";

export type SignInPage = {
  evaluate: (fn: (arg: any) => Promise<any>, arg: any) => Promise<any>;
};

export async function ensureSignedIn(page: SignInPage) {
  const requestStatus = async (url: string, method = "GET") => {
    const timeoutMs = 30_000;
    const result = await page.evaluate(
      async ({ url, method, timeoutMs }: any) => {
        const controller = new AbortController();
        let timeoutId: number | undefined;
        const request = fetch(url, {
          method,
          signal: controller.signal,
        }).then((response) => ({ status: response.status }));
        const timeout = new Promise<{ timedOut: true }>((resolve) => {
          timeoutId = window.setTimeout(() => {
            controller.abort();
            resolve({ timedOut: true });
          }, timeoutMs);
        });
        try {
          return await Promise.race([request, timeout]);
        } finally {
          if (timeoutId !== undefined) window.clearTimeout(timeoutId);
        }
      },
      { url, method, timeoutMs },
    );
    if ("timedOut" in result) {
      throw new CouldNotRun(
        `${method === "GET" ? "GET " : "POST "}${url} timed out after ${timeoutMs}ms`,
      );
    }
    return result.status;
  };
  const status = () =>
    retryInfraOnce(() =>
      requestStatus("/_agent-native/actions/list-decks?limit=1"),
    );
  if ((await status()) === 200) return;
  await requestStatus("/_agent-native/auth/local-dev", "POST");
  const after = await status();
  if (after !== 200)
    throw new CouldNotRun(
      `not signed in (list-decks ${after}) after local-dev sign-in`,
    );
}
