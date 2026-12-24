import { expect, it } from "vitest";

import storeRedirect from "../netlify/edge-functions/store-redirect";

const origin = "https://www.agent-native.com";

it.each(["", "/fr-fr"])(
  "drops a copied query only on permanent Store redirects under %s",
  async (prefix) => {
    const path = prefix + "/apps/";
    const target = path + "mods/";
    const source = new Request(origin + path + "?tab=mods");
    const response = await storeRedirect(source, {
      next: async () =>
        new Response(null, {
          status: 301,
          headers: {
            location: origin + target + "?tab=mods",
            "netlify-vary": "query",
          },
        }),
    });
    expect(response?.status).toBe(301);
    expect(response?.headers.get("location")).toBe(target);
    expect(response?.headers.get("netlify-vary")).toBe("query");
  },
);

it.each(["/apps/", "/apps/mods/", "/fr-fr/apps/mods/"])(
  "drops the copied query when %s leads to a mod",
  async (path) => {
    const query = "?tab=mods&mod=simple-sidebar";
    const target = path.replace(/(mods\/)?$/, "mods/simple-sidebar/");
    const response = await storeRedirect(new Request(origin + path + query), {
      next: async () =>
        new Response(null, {
          status: 301,
          headers: { location: origin + target + query },
        }),
    });
    expect(response?.headers.get("location")).toBe(target);
  },
);

it("passes through supported filters, other destinations and a disabled Store", async () => {
  const source = new Request(origin + "/apps/?tab=mods&app=t3&q=sidebar");
  for (const response of [
    new Response(null, {
      status: 301,
      headers: { location: "/apps/mods/?app=t3&q=sidebar" },
    }),
    new Response(null, {
      status: 301,
      headers: { location: "/download/?tab=mods&app=t3&q=sidebar" },
    }),
    new Response(null, {
      status: 301,
      headers: {
        location: "https://example.com/apps/mods/?tab=mods&app=t3&q=sidebar",
      },
    }),
    new Response(null, { status: 404 }),
  ]) {
    expect(await storeRedirect(source, { next: async () => response })).toBe(
      response,
    );
  }
});

it.each(["/apps/?tab=apps", "/apps/mods/?tab=mods", "/apps/?q=paint"])(
  "does not intercept %s",
  async (path) => {
    expect(
      await storeRedirect(new Request(origin + path), {
        next: async () => {
          throw new Error("Unexpected interception");
        },
      }),
    ).toBeUndefined();
  },
);
