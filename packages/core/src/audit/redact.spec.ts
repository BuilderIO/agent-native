import { describe, expect, it } from "vitest";

import {
  redactArgsToJson,
  redactedArgsWereCut,
  redactTextToSummary,
  __test,
} from "./redact.js";

describe("redactArgsToJson", () => {
  it("redacts credential-looking keys", () => {
    const json = redactArgsToJson({
      title: "My doc",
      apiKey: "abc123",
      password: "hunter2",
      nested: { authToken: "zzz", keep: "ok" },
    });
    const parsed = JSON.parse(json!);
    expect(parsed.title).toBe("My doc");
    expect(parsed.apiKey).toBe("[redacted]");
    expect(parsed.password).toBe("[redacted]");
    expect(parsed.nested.authToken).toBe("[redacted]");
    expect(parsed.nested.keep).toBe("ok");
  });

  it("redacts bearer tokens and long opaque strings by value", () => {
    expect(__test.looksSecret("Bearer abcdef....")).toBe(true);
    expect(__test.looksSecret("abcdefghij".repeat(4))).toBe(true);
    expect(__test.looksSecret("sk" + "-" + "live01234567")).toBe(true);
    expect(__test.looksSecret("hello world")).toBe(false);
    expect(__test.looksSecret("short")).toBe(false);

    const json = redactArgsToJson({ note: "Bearer secret-token-value-here" });
    expect(JSON.parse(json!).note).toBe("[redacted]");
  });

  it("redacts a credential inside an ordinary string, keeping the text around it", () => {
    const parsed = JSON.parse(
      redactArgsToJson({
        notes: "Call it with\nAuthorization: Bearer short-token\nthen run it",
        steps: ["export password=hunter2", "then run it"],
      })!,
    );
    expect(parsed.notes).toBe(
      "Call it with\nAuthorization: [redacted]\nthen run it",
    );
    expect(parsed.steps).toEqual(["export password=[redacted]", "then run it"]);
  });

  it.each([
    ["Authorization: Basic ZmFrZTpmYWtl", "Authorization: [redacted]"],
    ["Authorization: Bearer fake-token", "Authorization: [redacted]"],
    ["Use token=Bearer fake-credential", "Use token=[redacted]"],
    [
      String.raw`Use token="Bearer fake\"quoted\" phrase" next=visible`,
      'Use token="[redacted]" next=visible',
    ],
    [
      String.raw`Use token='Bearer fake\'quoted\' phrase' next=visible`,
      "Use token='[redacted]' next=visible",
    ],
    [
      'Use token=Bearer "fake phrase" next=visible',
      "Use token=[redacted] next=visible",
    ],
    [
      "Authorization:\n  Bearer fake-token\nBody: visible",
      "Authorization:\n  [redacted]\nBody: visible",
    ],
    [
      "Authorization: Bearer\nfake-token\nBody: visible",
      "Authorization: [redacted]\nBody: visible",
    ],
    [
      "Authorization: Basic\r\n  ZmFrZTpmYWtl\r\nBody: visible",
      "Authorization: [redacted]\r\nBody: visible",
    ],
    [
      "Authorization: fake-token\nBody: visible",
      "Authorization: [redacted]\nBody: visible",
    ],
    [
      "Authorization: Bearer-ish\nBody: visible",
      "Authorization: [redacted]\nBody: visible",
    ],
    [
      "Authorization: Api-Key\nfake-secret-value\nBody: visible",
      "Authorization: [redacted]\nBody: visible",
    ],
    [
      'Authorization: "Api-Key"\nfake-secret-value\nBody: visible',
      'Authorization: "[redacted]"\nBody: visible',
    ],
    [
      'Authorization: Api-Key\n"fake-secret-value"\nBody: visible',
      "Authorization: [redacted]\nBody: visible",
    ],
    [
      "Authorization: \"Api-Key\"\n  'fake-secret-value'\nBody: visible",
      'Authorization: "[redacted]"\nBody: visible',
    ],
    [
      'Authorization: Api-Key\n"fake-secret-value\nBody: visible',
      "Authorization: [redacted]\nBody: visible",
    ],
    [
      'Authorization: "Api-Key"\n\'fake-secret-value\nBody: visible',
      'Authorization: "[redacted]"\nBody: visible',
    ],
    [
      'Authorization: Digest\nusername="fake", response="fake"\nBody: visible',
      "Authorization: [redacted]\nBody: visible",
    ],
    [
      "Authorization: fake-token\nThis is ordinary text",
      "Authorization: [redacted]\nThis is ordinary text",
    ],
    [
      'Authorization: fake-token\n  "body": "visible"',
      'Authorization: [redacted]\n  "body": "visible"',
    ],
    [
      "Authorization:\nContent-Type: application/json\nBody: visible",
      "Authorization:\nContent-Type: application/json\nBody: visible",
    ],
    [
      "Authorization:\nfake-token\nBody: visible",
      "Authorization:\n[redacted]\nBody: visible",
    ],
    [
      "Authorization:\n   \nBody: visible",
      "Authorization:\n   \nBody: visible",
    ],
    ["Authorization:   \nBody: visible", "Authorization:   \nBody: visible"],
    [
      "Authorization:\n\nfake-token\nBody: visible",
      "Authorization:\n\n[redacted]\nBody: visible",
    ],
    ["password:\nBody: visible", "password:\nBody: visible"],
    ["password:\nfake-phrase\nvisible", "password:\n[redacted]\nvisible"],
    ["token=\nfake-value next=visible", "token=\n[redacted] next=visible"],
    [
      'Authorization: Digest username="fake", realm="fake"',
      "Authorization: [redacted]",
    ],
    [
      '{"Authorization":"Basic ZmFrZTpmYWtl"}',
      '{"Authorization":"[redacted]"}',
    ],
    [
      'password="fake phrase with spaces" next=visible',
      'password="[redacted]" next=visible',
    ],
    [
      "password='fake phrase with spaces' next=visible",
      "password='[redacted]' next=visible",
    ],
    [
      String.raw`password="fake \"quoted\" phrase" next=visible`,
      'password="[redacted]" next=visible',
    ],
  ])("redacts complete embedded credentials in %s", (text, expected) => {
    expect(JSON.parse(redactArgsToJson({ notes: text })!).notes).toBe(expected);
    expect(redactTextToSummary(text)).toBe(expected);
  });

  it("preserves UUIDs and paths when generic opaque values are disabled", () => {
    const googleApiKey = ["AI", "za", "Sy"].join("") + "x".repeat(33);
    const values = {
      id: "123e4567-e89b-12d3-a456-426614174000",
      path: "/workspace/project/packages/core/src/agent/harness/store.ts",
      text: `request failed with ${googleApiKey}`,
    };

    expect(
      JSON.parse(
        redactArgsToJson(values, {
          redactEmbeddedSecrets: true,
          redactGenericOpaqueStrings: false,
        })!,
      ),
    ).toEqual({
      ...values,
      text: "request failed with [redacted]",
    });
  });

  it("keeps item IDs for a reviewer, and still hides everything else", () => {
    const id = "sql-dashboard-123e4567-e89b-12d3-a456-426614174000";
    const opaque = "x".repeat(40);
    const read = (redactGenericOpaqueStrings?: "except-ids") =>
      JSON.parse(
        redactArgsToJson(
          {
            resourceId: id,
            ids: [id],
            dashboardID: id,
            RECORD_ID: id,
            secretId: id,
            secretIds: [id, `ghp_${opaque}`],
            pageIdOrUrl: id,
            body: { secretId: id },
            note: opaque,
            PHPSESSID: opaque,
            sessionId: opaque,
            clientId: `ghp_${opaque}`,
            ownerId: { note: opaque },
          },
          { redactGenericOpaqueStrings },
        ) ?? "null",
      );

    expect(read("except-ids")).toEqual({
      resourceId: id,
      ids: [id],
      dashboardID: id,
      RECORD_ID: id,
      secretId: id,
      secretIds: [id, "[redacted]"],
      pageIdOrUrl: id,
      body: { secretId: "[redacted]" },
      note: "[redacted]",
      PHPSESSID: "[redacted]",
      sessionId: "[redacted]",
      clientId: "[redacted]",
      ownerId: { note: "[redacted]" },
    });
    expect(read()).toMatchObject({
      resourceId: "[redacted]",
      secretId: "[redacted]",
    });
  });

  it.each([
    "/gmail/v1/users/me/messages/18c2f0a1b2c3d4e5",
    "/gmail/v1/users/me/messages/batchDelete",
    "/gmail/v1/users/me/drafts/r-7421845390123456789",
    "/gmail/v1/users/me/labels/Label_8372645182736451827",
    "/conversations.acceptSharedInvite",
  ])("shows a reviewer the API path %s", (path) => {
    const shown = { redactGenericOpaqueStrings: "except-ids" } as const;
    const hidden = JSON.stringify({ path: "[redacted]" });

    expect(redactArgsToJson({ path }, shown)).toBe(JSON.stringify({ path }));
    expect(redactArgsToJson({ path })).toBe(hidden);
    expect(redactArgsToJson({ body: { path } }, shown)).toBe(
      `{"body":${hidden}}`,
    );
  });

  it.each([
    [
      `/gmail/v1/users/me/settings/filters/${"aB3".repeat(12)}`,
      "/gmail/v1/users/me/settings/filters/[redacted]",
    ],
    [
      "/api/v1/users/verify-email/3f9a1c7be2d8",
      "/api/v1/users/verify-email/[redacted]",
    ],
    [
      "/api/v1/teams/members/3f9a1c7be2d84f60a5b19c3d",
      "/api/v1/teams/members/[redacted]",
    ],
    [
      "/services/T00000000/B00000000/abcdefghijklmnop",
      "/services/[redacted]/[redacted]/[redacted]",
    ],
    ["wjalrxutnfemi/K7MDENG/bPxRfiCYEXAMPLE", "[redacted]"],
    [`/${"a".repeat(200_000)}`, "/[redacted]"],
  ])("hides what could be a secret in an API path (%#)", (path, shown) => {
    expect(
      redactArgsToJson({ path }, { redactGenericOpaqueStrings: "except-ids" }),
    ).toBe(JSON.stringify({ path: shown }));
  });

  it("redacts embedded credentials before truncating oversized strings", () => {
    const googleApiKey = ["AI", "za", "Sy"].join("") + "x".repeat(33);
    const text = `request failed with ${googleApiKey}; ${"safe output ".repeat(80)}`;
    const json = redactArgsToJson(
      { text },
      {
        maxJson: 256,
        maxString: 128,
        redactEmbeddedSecrets: true,
        redactGenericOpaqueStrings: false,
      },
    )!;
    const output = JSON.parse(json) as { text: string };

    expect(output.text).not.toContain(googleApiKey);
    expect(output.text).toContain("[redacted]");
    expect(output.text).toContain("more chars");
    expect(json.length).toBeLessThanOrEqual(256);
  });

  it("redacts webhook URLs under a generic field, regardless of key", () => {
    expect(
      __test.looksSecret(
        "https://hooks.slack.com/services/T000/B000/XXXXXXXXXXXXXXXX",
      ),
    ).toBe(true);
    expect(
      __test.looksSecret("https://discord.com/api/webhooks/123/abcDEF"),
    ).toBe(true);
    const json = redactArgsToJson({
      value: "https://hooks.slack.com/services/T000/B000/XXXXXXXXXXXXXXXX",
    });
    expect(JSON.parse(json!).value).toBe("[redacted]");
  });

  it("truncates very long (non-secret) strings", () => {
    const long = "lorem ipsum ".repeat(500);
    const json = redactArgsToJson({ body: long });
    const parsed = JSON.parse(json!);
    expect(parsed.body.length).toBeLessThan(long.length);
    expect(parsed.body).toContain("more chars");
  });

  it("keeps the output parseable when the whole payload is truncated", () => {
    const sentence = "word ".repeat(200);
    const big = Object.fromEntries(
      Array.from({ length: 10 }, (_, i) => [`f${i}`, sentence]),
    );
    const json = redactArgsToJson(big);
    expect(() => JSON.parse(json!)).not.toThrow();
    const parsed = JSON.parse(json!);
    expect(parsed._auditTruncated).toBe(true);
    expect(typeof parsed.preview).toBe("string");
  });

  it("honours a caller-supplied cap, envelope included", () => {
    const json = redactArgsToJson(
      { command: "echo hi; ".repeat(500), cwd: "/repo" },
      { maxJson: 256, maxString: 64 },
    );
    expect(json!.length).toBeLessThanOrEqual(256);
    expect(() => JSON.parse(json!)).not.toThrow();
  });

  it("returns null for nullish input", () => {
    expect(redactArgsToJson(null)).toBeNull();
    expect(redactArgsToJson(undefined)).toBeNull();
  });

  it("never throws on circular structures", () => {
    const a: any = { name: "x" };
    a.self = a;
    expect(() => redactArgsToJson(a)).not.toThrow();
  });

  it("tells a cut from a redaction", () => {
    const parsed = (args: unknown, limits?: { maxString: number }) =>
      JSON.parse(redactArgsToJson(args, limits)!);
    expect(redactedArgsWereCut(parsed({ apiKey: "sk-live-1" }))).toBe(false);
    expect(redactedArgsWereCut(parsed({ to: ["a@x.com", "b@x.com"] }))).toBe(
      false,
    );
    expect(
      redactedArgsWereCut(
        parsed({ body: "word ".repeat(20) }, { maxString: 10 }),
      ),
    ).toBe(true);
    expect(
      redactedArgsWereCut(
        parsed({ to: Array.from({ length: 101 }, (_, i) => `p${i}@x.com`) }),
      ),
    ).toBe(true);
    expect(
      redactedArgsWereCut(
        parsed(
          Object.fromEntries(
            Array.from({ length: 101 }, (_, i) => [`k${i}`, i]),
          ),
        ),
      ),
    ).toBe(true);
    expect(
      redactedArgsWereCut(
        parsed({ a: { b: { c: { d: { e: { f: { g: 1 } } } } } } }),
      ),
    ).toBe(true);
    expect(
      redactedArgsWereCut(
        parsed(
          Object.fromEntries(
            Array.from({ length: 10 }, (_, i) => [
              `f${i}`,
              "word ".repeat(200),
            ]),
          ),
        ),
      ),
    ).toBe(true);
  });
});

describe("redactTextToSummary", () => {
  it("redacts a quoted value when the summary boundary cuts an escape", () => {
    const text = 'password="' + "x".repeat(85) + '\\fake suffix"';
    const summary = redactTextToSummary(text, 64);
    expect(summary).toContain('password="[redacted]"');
    expect(summary).not.toContain("x".repeat(10));
  });

  it("keeps short text verbatim and marks clipped text", () => {
    expect(redactTextToSummary("all good", 100)).toBe("all good");

    const long = "line of output\n".repeat(500);
    const summary = redactTextToSummary(long, 200)!;
    expect(summary.length).toBeLessThanOrEqual(200);
    expect(summary).toContain("more chars");
  });

  it("redacts a result that is nothing but a credential", () => {
    expect(redactTextToSummary("sk-live-000000000000000000000000")).toBe(
      "[redacted]",
    );
    expect(redactTextToSummary("")).toBeNull();
  });

  it("redacts credentials embedded in text and JSON fields", () => {
    const summary = redactTextToSummary(
      'request failed:\nAuthorization: Bearer fake-bearer-value\ntoken=fake-token-value body={"apiKey":"fake-api-key"}',
    );
    expect(summary).toContain("Authorization: [redacted]");
    expect(summary).toContain("token=[redacted]");
    expect(summary).toContain('"apiKey":"[redacted]"');
    expect(summary).not.toContain("fake-bearer-value");
    expect(summary).not.toContain("fake-token-value");
    expect(summary).not.toContain("fake-api-key");
  });
});
