import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  isHostedRuntime,
  isLongRunningHostedRuntime,
  isShortRequestWallRuntime,
} from "./host-runtime.js";

const HOST_MARKERS = [
  "NETLIFY",
  "NETLIFY_LOCAL",
  "SITE_ID",
  "AWS_LAMBDA_FUNCTION_NAME",
  "CF_PAGES",
  "VERCEL",
  "VERCEL_ENV",
  "RENDER",
  "FLY_APP_NAME",
  "K_SERVICE",
];

let savedEnv: NodeJS.ProcessEnv;

beforeEach(() => {
  savedEnv = process.env;
  process.env = Object.fromEntries(
    Object.entries(savedEnv).filter(([key]) => !HOST_MARKERS.includes(key)),
  );
});

afterEach(() => {
  process.env = savedEnv;
});

describe("host runtime classification", () => {
  it.each<[string, Record<string, string>, [boolean, boolean, boolean]]>([
    ["no host markers", {}, [false, false, false]],
    [
      "netlify dev",
      { NETLIFY_LOCAL: "true", SITE_ID: "site" },
      [false, false, false],
    ],
    [
      "NETLIFY=false",
      { NETLIFY: "false", K_SERVICE: "svc" },
      [false, false, false],
    ],
    ["Netlify site id", { SITE_ID: "site" }, [true, false, true]],
    ["Netlify flag", { NETLIFY: "true" }, [true, false, true]],
    ["Lambda", { AWS_LAMBDA_FUNCTION_NAME: "fn" }, [true, false, true]],
    [
      "Lambda under netlify dev",
      { AWS_LAMBDA_FUNCTION_NAME: "fn", NETLIFY_LOCAL: "true" },
      [false, false, false],
    ],
    ["Cloudflare Pages", { CF_PAGES: "1" }, [true, false, true]],
    ["Vercel", { VERCEL: "1" }, [true, false, true]],
    ["Vercel env", { VERCEL_ENV: "production" }, [true, false, true]],
    ["Cloud Run", { K_SERVICE: "svc" }, [true, true, false]],
    ["Fly", { FLY_APP_NAME: "app" }, [true, true, false]],
    ["Render", { RENDER: "true" }, [true, true, false]],
    [
      "Cloud Run marker under Netlify site id",
      { K_SERVICE: "svc", SITE_ID: "site" },
      [true, false, true],
    ],
    [
      "Cloud Run marker under Netlify flag",
      { K_SERVICE: "svc", NETLIFY: "true" },
      [true, false, true],
    ],
    [
      "Cloud Run marker under Lambda",
      { K_SERVICE: "svc", AWS_LAMBDA_FUNCTION_NAME: "fn" },
      [true, false, true],
    ],
    [
      "Cloud Run marker under Cloudflare Pages",
      { K_SERVICE: "svc", CF_PAGES: "1" },
      [true, false, true],
    ],
    [
      "Cloud Run marker under Vercel",
      { K_SERVICE: "svc", VERCEL: "1" },
      [true, false, true],
    ],
    [
      "Cloud Run marker under Vercel env",
      { K_SERVICE: "svc", VERCEL_ENV: "preview" },
      [true, false, true],
    ],
  ])("%s", (_label, env, [hosted, longRunning, shortWall]) => {
    Object.assign(process.env, env);
    expect([
      isHostedRuntime(),
      isLongRunningHostedRuntime(),
      isShortRequestWallRuntime(),
    ]).toEqual([hosted, longRunning, shortWall]);
  });
});
