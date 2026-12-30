import { expect, it, vi } from "vitest";

import { CouldNotRun } from "./run-outcomes.ts";
import { ensureSignedIn, type SignInPage } from "./run-sign-in.ts";

type Request = { url: string; method: string };

function fakePage(respond: (request: Request, attempt: number) => object) {
  const requests: Request[] = [];
  const page: SignInPage = {
    evaluate: vi.fn(async (_fn, arg) => {
      const request = arg as Request;
      requests.push({ url: request.url, method: request.method });
      return respond(request, requests.length) as Awaited<
        ReturnType<typeof _fn>
      >;
    }),
  };
  return { page, requests };
}

it("retries a timed-out GET status probe once and succeeds", async () => {
  const { page, requests } = fakePage((_request, attempt) =>
    attempt === 1 ? { timedOut: true } : { status: 200 },
  );

  await expect(ensureSignedIn(page)).resolves.toBeUndefined();
  expect(requests.map((r) => r.method)).toEqual(["GET", "GET"]);
});

it("propagates the second timeout when both GET probes time out", async () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  try {
    const { page, requests } = fakePage(() => ({ timedOut: true }));

    await expect(ensureSignedIn(page)).rejects.toThrow(
      /GET \/_agent-native\/actions\/list-decks\?limit=1 timed out/,
    );
    expect(requests.map((r) => r.method)).toEqual(["GET", "GET"]);
    expect(warn).toHaveBeenCalledTimes(1);
  } finally {
    warn.mockRestore();
  }
});

it("does not retry a timed-out sign-in POST", async () => {
  const { page, requests } = fakePage((request) =>
    request.method === "POST" ? { timedOut: true } : { status: 401 },
  );

  await expect(ensureSignedIn(page)).rejects.toThrow(
    /POST \/_agent-native\/auth\/local-dev timed out/,
  );
  expect(requests.map((r) => r.method)).toEqual(["GET", "POST"]);
});

it("does not retry an HTTP auth failure after sign-in", async () => {
  const { page, requests } = fakePage(() => ({ status: 401 }));

  await expect(ensureSignedIn(page)).rejects.toThrow(CouldNotRun);
  expect(requests.map((r) => r.method)).toEqual(["GET", "POST", "GET"]);
});
