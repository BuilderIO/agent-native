import { afterEach, describe, expect, it, vi } from "vitest";

import action from "./upload-image.js";

afterEach(() => vi.restoreAllMocks());

describe("upload-image action SSRF guard", () => {
  it("rejects internal URLs as typed client errors without fetching them", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    await expect(
      action.run({ url: "http://169.254.169.254/latest/meta-data/" }),
    ).rejects.toMatchObject({ errorCode: "unsafe_url", statusCode: 400 });
    await expect(
      action.run({ url: "http://127.0.0.1:9/avatar.png" }),
    ).rejects.toMatchObject({ errorCode: "unsafe_url", statusCode: 400 });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("rejects redirects to private addresses as typed client errors", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(null, {
        status: 302,
        headers: { location: "http://169.254.169.254/" },
      }),
    );
    await expect(
      action.run({ url: "http://93.184.216.34/logo.png" }),
    ).rejects.toMatchObject({ errorCode: "unsafe_url", statusCode: 400 });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(fetchSpy).toHaveBeenCalledWith(
      "http://93.184.216.34/logo.png",
      expect.objectContaining({ redirect: "manual" }),
    );
  });

  it("rethrows non-Error fetch failures unchanged", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockRejectedValue("fetch failed");
    await expect(
      action.run({ url: "http://93.184.216.34/logo.png" }),
    ).rejects.toBe("fetch failed");
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });
});

it("serves upload-image to outside agents unlisted, through tool search", () => {
  expect(action.mcpTool).toBe("search");
});
