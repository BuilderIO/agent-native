import { renderToString } from "react-dom/server";
import { createRoutesStub } from "react-router";
import { describe, expect, it, vi } from "vitest";

const reads = vi.hoisted(() => ({ calls: [] as Array<[string, unknown]> }));

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));
vi.mock("@agent-native/core/client/hooks", () => ({
  useActionQuery: (name: string, params: unknown) => {
    reads.calls.push([name, params]);
    return { isPending: true, isError: false, data: undefined };
  },
  callAction: vi.fn(),
  useSession: () => ({ session: null }),
}));

import * as route from "./form.$token";

const TOKEN = "AbCdEfGhIjKlMnOpQrStUvWx";

describe("the form link route", () => {
  it("serves one impersonal shell: no loader, and HTML that holds nothing of the form", () => {
    expect("loader" in route).toBe(false);
    const Stub = createRoutesStub([
      { path: "/form/:token", Component: route.default },
    ]);

    const html = renderToString(<Stub initialEntries={[`/form/${TOKEN}`]} />);

    expect(html).toContain('aria-busy="true"');
    expect(html).not.toContain("<h1");
    expect(html).not.toContain("<input");
    expect(reads.calls).toEqual([
      ["get-content-form", { link: TOKEN, answeringAs: "anonymous" }],
    ]);
  });

  it("keeps the link out of search and out of other sites' referrer logs", () => {
    const headers = route.headers({
      loaderHeaders: new Headers(),
      parentHeaders: new Headers(),
      actionHeaders: new Headers(),
      errorHeaders: undefined,
    });
    expect(headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
    expect(headers.get("Referrer-Policy")).toBe("no-referrer");
    expect(route.meta({} as never)).toEqual(
      expect.arrayContaining([
        { name: "robots", content: "noindex, nofollow" },
        { name: "referrer", content: "no-referrer" },
      ]),
    );
  });
});
