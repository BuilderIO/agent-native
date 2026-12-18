// @vitest-environment happy-dom

import { describe, expect, it } from "vitest";

import {
  routePathname,
  scrubUrl,
} from "../../../../packages/core/src/client/url-scrub.js";
import { shouldCaptureContentPath } from "./content-tracking";
import { isWorkingCopyRoute } from "./working-copies";

const TOKEN = "q0F3m9ZkVbT2yLx8Wc5Rn1Hd7Ps4Ju6Ge0Ai3Ko9Mt2";

describe("Content's analytics on a form's link page", () => {
  it("records no session replay or page content there", () => {
    expect(shouldCaptureContentPath(`/form/${TOKEN}`)).toBe(false);
    expect(shouldCaptureContentPath(`/content/form/${TOKEN}/`)).toBe(false);
    expect(shouldCaptureContentPath("/page/doc-1")).toBe(true);
    expect(shouldCaptureContentPath("/form")).toBe(true);
  });

  it("records no session replay or page content on a working copy page", () => {
    expect(shouldCaptureContentPath("/working-copy")).toBe(false);
    expect(shouldCaptureContentPath("/content/working-copy/")).toBe(false);
    expect(shouldCaptureContentPath("/working-copy-notes")).toBe(true);
  });

  it("records no session replay or page content on a page shown in a chat", () => {
    expect(shouldCaptureContentPath("/view/page")).toBe(false);
    expect(shouldCaptureContentPath("/content/view/page/")).toBe(false);
    expect(shouldCaptureContentPath("/views")).toBe(true);
  });

  it("matches the working copy route whatever its case and trailing slash, as the sidebar does", () => {
    for (const path of [
      "/Working-Copy",
      "/WORKING-COPY/",
      "/content/Working-Copy",
      "/working-copy/",
    ]) {
      expect(isWorkingCopyRoute(path)).toBe(true);
      expect(shouldCaptureContentPath(path)).toBe(false);
    }
    for (const path of ["/working-copy/notes", "/my-working-copy", "/"]) {
      expect(isWorkingCopyRoute(path)).toBe(false);
    }
  });

  it("sends the link page's path without its token in page views and error reports", () => {
    expect(routePathname(`/form/${TOKEN}`)).toBe("/form/:id");
    expect(
      scrubUrl(`https://content.example/form/${TOKEN}`, { routePath: true }),
    ).not.toContain(TOKEN);
  });
});
