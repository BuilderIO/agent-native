import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { getAppConfig, resetAppConfigForTests } from "./index.js";
import { stagedUploadsConfig } from "./staged-uploads.js";

const MIB = 1024 * 1024;
const originalEnv = { ...process.env };
const ENV_NAMES = [
  "AGENT_NATIVE_TRANSPORT_CEILING_BYTES",
  "AGENT_NATIVE_STAGED_UPLOAD_MAX_BYTES",
  "AGENT_NATIVE_STAGED_UPLOAD_USER_QUOTA_BYTES",
] as const;

describe("staged uploads config", () => {
  beforeEach(() => {
    resetAppConfigForTests();
    process.env = { ...originalEnv };
    for (const name of ENV_NAMES) delete process.env[name];
  });

  afterEach(() => {
    resetAppConfigForTests();
    process.env = { ...originalEnv };
  });

  it("defaults to no configured ceiling, 50 MiB uploads and a 256 MiB quota", () => {
    expect(getAppConfig().stagedUploads).toEqual({
      maxUploadBytes: 50 * MIB,
      perUserQuotaBytes: 256 * MIB,
    });
  });

  it("reads every field from its environment alias", () => {
    process.env.AGENT_NATIVE_TRANSPORT_CEILING_BYTES = String(2 * MIB);
    process.env.AGENT_NATIVE_STAGED_UPLOAD_MAX_BYTES = String(10 * MIB);
    process.env.AGENT_NATIVE_STAGED_UPLOAD_USER_QUOTA_BYTES = String(20 * MIB);
    expect(getAppConfig().stagedUploads).toEqual({
      transportCeilingBytes: 2 * MIB,
      maxUploadBytes: 10 * MIB,
      perUserQuotaBytes: 20 * MIB,
    });
  });

  it("accepts a null ceiling and refuses one under 1 MiB", () => {
    expect(
      stagedUploadsConfig.parse({ transportCeilingBytes: null })
        .transportCeilingBytes,
    ).toBeNull();
    expect(
      stagedUploadsConfig.parse({ transportCeilingBytes: MIB })
        .transportCeilingBytes,
    ).toBe(MIB);
    expect(
      stagedUploadsConfig.safeParse({ transportCeilingBytes: MIB - 1 }).success,
    ).toBe(false);
    expect(
      stagedUploadsConfig.safeParse({ transportCeilingBytes: MIB + 0.5 })
        .success,
    ).toBe(false);
  });

  it("refuses zero, negative and fractional sizes", () => {
    for (const value of [0, -1, 1.5]) {
      expect(
        stagedUploadsConfig.safeParse({ maxUploadBytes: value }).success,
      ).toBe(false);
      expect(
        stagedUploadsConfig.safeParse({ perUserQuotaBytes: value }).success,
      ).toBe(false);
    }
  });
});
