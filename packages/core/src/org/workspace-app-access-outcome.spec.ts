import { describe, expect, it } from "vitest";

import {
  isWorkspaceAccessRecordFailure,
  workspaceAppAccessFailure,
  workspaceAccessFailureDiagnostic,
} from "./index.js";
import {
  describeFetchFailure,
  isWorkspaceAppAccessUnavailable,
  registryErrorDetail,
  WORKSPACE_APP_ACCESS_UNAVAILABLE_MESSAGE,
  workspaceAppAccessUnavailable,
  workspaceAppAccessUnavailableBody,
} from "./workspace-app-access-outcome.js";

describe("workspace app access outcome", () => {
  it("requires a matching 500 and either the guard or action operator code", () => {
    const reason = "access-record-failed";
    const guard = workspaceAppAccessUnavailableBody(
      workspaceAppAccessUnavailable(reason),
    );
    const action = workspaceAppAccessFailure(reason);
    expect(isWorkspaceAccessRecordFailure(500, guard)).toBe(true);
    expect(isWorkspaceAccessRecordFailure(500, action)).toBe(true);
    expect(isWorkspaceAccessRecordFailure(503, guard)).toBe(false);
    expect(isWorkspaceAccessRecordFailure(403, action)).toBe(false);
    expect(isWorkspaceAccessRecordFailure(500, { errorCode: reason })).toBe(
      false,
    );
    expect(
      isWorkspaceAccessRecordFailure(500, { code: action.errorCode }),
    ).toBe(false);
    expect(isWorkspaceAccessRecordFailure(500, reason)).toBe(false);
    expect(isWorkspaceAccessRecordFailure(500, null)).toBe(false);
  });
  it("retains only allowlisted error diagnostics", () => {
    const error = Object.assign(new Error("private payload"), {
      code: "42P01",
    });
    error.name = "private user value";
    expect(workspaceAccessFailureDiagnostic(error)).toEqual({
      kind: "Error",
      databaseCode: "42P01",
    });
    error.code = "secret";
    expect(workspaceAccessFailureDiagnostic(error)).toEqual({ kind: "Error" });
    expect(workspaceAccessFailureDiagnostic("private value")).toEqual({
      kind: "NonError",
    });
    const unreadable = Object.defineProperty(new Error(), "code", {
      get() {
        throw new Error("secret");
      },
    });
    expect(workspaceAccessFailureDiagnostic(unreadable)).toEqual({
      kind: "UnreadableError",
    });
  });

  it("tells an unavailable outcome apart from a verdict", () => {
    const outcome = workspaceAppAccessUnavailable("registry-timeout");

    expect(isWorkspaceAppAccessUnavailable(outcome)).toBe(true);
    expect(isWorkspaceAppAccessUnavailable(true)).toBe(false);
    expect(isWorkspaceAppAccessUnavailable(false)).toBe(false);
    expect(isWorkspaceAppAccessUnavailable(null)).toBe(false);
    expect(isWorkspaceAppAccessUnavailable("unavailable")).toBe(false);
  });

  it("builds a 503 body that keeps the stable message and adds the cause", () => {
    const body = workspaceAppAccessUnavailableBody(
      workspaceAppAccessUnavailable("registry-http-error", {
        upstreamStatus: 401,
        audience: "https://workspace.example.test/dispatch",
        detail: "Unauthorized",
      }),
    );

    expect(body).toEqual({
      error: WORKSPACE_APP_ACCESS_UNAVAILABLE_MESSAGE,
      code: "registry-http-error",
      upstreamStatus: 401,
      audience: "https://workspace.example.test/dispatch",
      detail: "Unauthorized",
    });
  });

  it("keeps operator faults distinct from retryable failures", () => {
    const outcome = workspaceAppAccessUnavailable("access-record-failed");
    expect(workspaceAppAccessFailure(outcome.reason)).toEqual({
      statusCode: 500,
      errorCode: "workspace_app_access_record_failed",
      message: "Workspace app access records require administrator attention.",
    });
    expect(workspaceAppAccessUnavailableBody(outcome)).toEqual({
      code: "access-record-failed",
      error: "Workspace app access records require administrator attention.",
    });
    expect(workspaceAppAccessFailure("local-access-lookup-failed")).toEqual({
      statusCode: 503,
      errorCode: "workspace_app_access_unavailable",
      message: WORKSPACE_APP_ACCESS_UNAVAILABLE_MESSAGE,
    });
  });

  it("omits fields that were never known instead of sending empty values", () => {
    expect(
      workspaceAppAccessUnavailableBody(
        workspaceAppAccessUnavailable("a2a-secret-missing"),
      ),
    ).toEqual({
      error: WORKSPACE_APP_ACCESS_UNAVAILABLE_MESSAGE,
      code: "a2a-secret-missing",
    });
  });

  it("bounds upstream detail and strips control characters", () => {
    const outcome = workspaceAppAccessUnavailable("registry-http-error", {
      detail: `line one\n\tline two\u0000${"x".repeat(400)}`,
    });

    expect(outcome.detail).not.toMatch(/[\u0000-\u001f]/);
    expect(outcome.detail?.startsWith("line one line two")).toBe(true);
    expect(outcome.detail?.length).toBeLessThanOrEqual(161);
    expect(outcome.detail?.endsWith("…")).toBe(true);
  });

  it("drops detail that is only whitespace", () => {
    expect(
      workspaceAppAccessUnavailable("registry-http-error", { detail: " \n " }),
    ).not.toHaveProperty("detail");
  });

  describe("registryErrorDetail", () => {
    it.each([
      [{ error: "Unauthorized" }, "Unauthorized"],
      [{ statusMessage: "Bad Gateway" }, "Bad Gateway"],
      [{ message: "boom" }, "boom"],
    ])("falls back to the first readable text in %j", (body, expected) => {
      expect(registryErrorDetail(body)).toBe(expected);
    });

    it.each([null, undefined, "text", 42, {}, { error: 7 }, { error: "  " }])(
      "yields nothing for an unreadable body %j",
      (body) => {
        expect(registryErrorDetail(body)).toBeUndefined();
      },
    );
  });

  describe("describeFetchFailure", () => {
    it("names the class and the cause code, never the message", () => {
      const error = Object.assign(new TypeError("fetch failed: db:5432"), {
        cause: { code: "ENOTFOUND" },
      });

      expect(describeFetchFailure(error)).toEqual({
        timedOut: false,
        detail: "TypeError:ENOTFOUND",
      });
    });

    it.each(["AbortError", "TimeoutError"])(
      "treats %s as a timeout",
      (name) => {
        const error = new Error("aborted");
        error.name = name;

        expect(describeFetchFailure(error)).toEqual({
          timedOut: true,
          detail: name,
        });
      },
    );

    it("does not throw on a non-Error rejection", () => {
      expect(describeFetchFailure("nope")).toEqual({
        timedOut: false,
        detail: "UnknownError",
      });
    });
  });
});
