// @vitest-environment happy-dom

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useDeleteResource } from "./use-resources.js";

type DeleteOptions = Parameters<typeof useDeleteResource>[0];

let root: Root | null = null;
let remove: ReturnType<typeof useDeleteResource>;

function Probe({ options }: { options: DeleteOptions }) {
  remove = useDeleteResource(options);
  return null;
}

async function requestedUrl(options?: DeleteOptions) {
  const fetchMock = vi.fn(
    async (_url: string, _init?: RequestInit) => new Response("{}"),
  );
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
  await act(async () =>
    root?.render(
      React.createElement(
        QueryClientProvider,
        { client: new QueryClient() },
        React.createElement(Probe, { options }),
      ),
    ),
  );
  await act(async () => remove.mutateAsync("skill-1"));
  expect(fetchMock).toHaveBeenCalledTimes(1);
  const [url, init] = fetchMock.mock.calls[0];
  expect(init?.method).toBe("DELETE");
  return url;
}

afterEach(async () => {
  await act(async () => root?.unmount());
  root = null;
  vi.unstubAllGlobals();
});

describe("useDeleteResource", () => {
  it.each([
    ["one file", undefined, ""],
    ["a skill's whole folder", { skillFolder: true }, "?skillFolder=true"],
    [
      "a move to Trash",
      { skillFolder: true, trashSkill: true },
      "?trashSkill=true",
    ],
  ])("asks the server for %s", async (_name, options, query) => {
    expect(await requestedUrl(options)).toBe(
      `/_agent-native/resources/skill-1${query}`,
    );
  });
});
