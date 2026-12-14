import { describe, expect, it } from "vitest";

import {
  getRemoteAgentIdFromPath,
  getResourceKind,
  getSkillNameFromPath,
  isSkillPath,
  isRemoteAgentPath,
  parseFrontmatter,
  parseFrontmatterBoolean,
  parseRemoteAgentManifest,
  parseRemoteAgentUrl,
  remoteAgentResourcePath,
  setFrontmatterField,
  skillFolderFromPath,
} from "./metadata.js";

describe("resource metadata", () => {
  it("parses trimmed agent profile metadata and rejects malformed hints", () => {
    expect(
      parseRemoteAgentManifest(
        JSON.stringify({
          id: "profiled",
          name: "Profiled",
          description: "  Useful peer  ",
          "agent-native": {
            whenToUse: ["  Draft a brief  "],
            aliases: ["  Support  ", "support", "Customer Care"],
          },
          url: "https://profiled.example.com",
        }),
        "remote-agents/profiled.json",
      ),
    ).toMatchObject({
      description: "Useful peer",
      whenToUse: ["Draft a brief"],
      aliases: ["Support", "Customer Care"],
    });
    for (const whenToUse of [
      [],
      ["  "],
      Array(7).fill("hint"),
      ["x".repeat(141)],
    ]) {
      const result = parseRemoteAgentManifest(
        JSON.stringify({
          id: "profiled",
          url: "https://profiled.example.com",
          "agent-native": { whenToUse },
        }),
        "remote-agents/profiled.json",
      );
      if (whenToUse.length === 0) expect(result).not.toBeNull();
      else
        expect(result).toMatchObject({
          id: "profiled",
          url: "https://profiled.example.com",
        });
    }
    for (const aliases of ["support", [" "], ["x".repeat(81)], ["a\nb"]]) {
      expect(
        parseRemoteAgentManifest(
          JSON.stringify({
            id: "profiled",
            url: "https://profiled.example.com",
            "agent-native": { aliases },
          }),
          "remote-agents/profiled.json",
        ),
      ).toMatchObject({ id: "profiled", url: "https://profiled.example.com" });
    }
    expect(
      parseRemoteAgentManifest(
        JSON.stringify({
          id: "base",
          name: "Base",
          description: 42,
          url: "https://base.example.com",
          "agent-native": "bad",
        }),
        "remote-agents/base.json",
      ),
    ).toMatchObject({
      id: "base",
      name: "Base",
      url: "https://base.example.com",
    });
    expect(
      parseRemoteAgentManifest(
        JSON.stringify({
          id: "partially-profiled",
          name: "Partially Profiled",
          description: "Useful description",
          "agent-native": {
            whenToUse: ["line\nbreak"],
            aliases: ["QR code"],
          },
          url: "https://profiled.example.com",
        }),
        "remote-agents/partially-profiled.json",
      ),
    ).toMatchObject({
      id: "partially-profiled",
      name: "Partially Profiled",
      description: "Useful description",
      aliases: ["QR code"],
      url: "https://profiled.example.com",
    });
  });

  it("treats remote-agents/*.json as the canonical remote-agent path", () => {
    expect(remoteAgentResourcePath("qa-agent")).toBe(
      "remote-agents/qa-agent.json",
    );
    expect(isRemoteAgentPath("remote-agents/qa-agent.json")).toBe(true);
    expect(getResourceKind("remote-agents/qa-agent.json")).toBe("remote-agent");
  });

  it("continues to recognize legacy agents/*.json remote-agent manifests", () => {
    const manifest = parseRemoteAgentManifest(
      JSON.stringify({
        name: "Legacy QA",
        url: "https://qa.example.com",
      }),
      "agents/legacy-qa.json",
    );

    expect(isRemoteAgentPath("agents/legacy-qa.json")).toBe(true);
    expect(getResourceKind("agents/legacy-qa.json")).toBe("remote-agent");
    expect(getRemoteAgentIdFromPath("agents/legacy-qa.json")).toBe("legacy-qa");
    expect(manifest).toMatchObject({
      id: "legacy-qa",
      path: "agents/legacy-qa.json",
      name: "Legacy QA",
      url: "https://qa.example.com",
    });
  });

  it("preserves custom card URLs and vault-backed auth references", () => {
    const manifest = parseRemoteAgentManifest(
      JSON.stringify({
        id: "foundry-qa",
        name: "Foundry QA",
        url: "https://foundry.example.com",
        cardUrl:
          "https://foundry.example.com/agents/qa/endpoint/protocols/a2a/agentCard/v1.0",
        auth: {
          type: "oauth-client-credentials",
          tokenUrl: "https://login.example.com/oauth2/token",
          clientId: "client-id",
          clientSecretRef: "FOUNDRY_CLIENT_SECRET",
          scope: "https://ai.azure.com/.default",
        },
      }),
      "remote-agents/foundry-qa.json",
    );

    expect(manifest).toMatchObject({
      id: "foundry-qa",
      cardUrl:
        "https://foundry.example.com/agents/qa/endpoint/protocols/a2a/agentCard/v1.0",
      auth: {
        type: "oauth-client-credentials",
        tokenUrl: "https://login.example.com/oauth2/token",
        clientId: "client-id",
        clientSecretRef: "FOUNDRY_CLIENT_SECRET",
        scope: "https://ai.azure.com/.default",
      },
    });
  });

  it("parses native Anthropic Managed Agents provider configuration", () => {
    const manifest = parseRemoteAgentManifest(
      JSON.stringify({
        id: "anthropic-managed",
        name: "Anthropic Managed Agent",
        url: "https://api.anthropic.com",
        kind: {
          provider: "anthropic-managed-agents",
          agentId: "agt_123",
          environmentId: "env_123",
          credentialRef: "ANTHROPIC_API_KEY",
        },
      }),
      "remote-agents/anthropic-managed.json",
    );

    expect(manifest).toMatchObject({
      kind: {
        provider: "anthropic-managed-agents",
        agentId: "agt_123",
        environmentId: "env_123",
        credentialRef: "ANTHROPIC_API_KEY",
      },
    });
  });

  it("defaults the native provider to Claude Platform when url is omitted", () => {
    const manifest = parseRemoteAgentManifest(
      JSON.stringify({
        id: "anthropic-managed",
        kind: {
          provider: "anthropic-managed-agents",
          agentId: "agt_123",
          environmentId: "env_123",
          credentialRef: "ANTHROPIC_API_KEY",
        },
      }),
      "remote-agents/anthropic-managed.json",
    );

    expect(manifest?.url).toBe("https://api.anthropic.com");
  });

  it("rejects incomplete native provider configuration", () => {
    expect(
      parseRemoteAgentManifest(
        JSON.stringify({
          url: "https://api.anthropic.com",
          kind: {
            provider: "anthropic-managed-agents",
            agentId: "agt_123",
            environmentId: "",
            credentialRef: "ANTHROPIC_API_KEY",
          },
        }),
        "remote-agents/invalid-anthropic.json",
      ),
    ).toBeNull();
  });

  it("rejects auth entries that contain values instead of references", () => {
    expect(
      parseRemoteAgentManifest(
        JSON.stringify({
          url: "https://agent.example.com",
          auth: { type: "bearer", credentialRef: "" },
        }),
        "remote-agents/invalid-auth.json",
      ),
    ).toBeNull();
    expect(
      parseRemoteAgentManifest(
        JSON.stringify({
          url: "https://agent.example.com",
          auth: {
            type: "oauth-client-credentials",
            tokenUrl: "https://login.example.com/token",
            clientId: "client-id",
            clientSecretRef: "",
          },
        }),
        "remote-agents/invalid-oauth.json",
      ),
    ).toBeNull();
  });

  it("requires HTTPS for credential-bearing hosted URLs", () => {
    expect(parseRemoteAgentUrl("http://agent.example.test/card")).toBe(
      "http://agent.example.test/card",
    );
    expect(
      parseRemoteAgentUrl("http://agent.example.test/card", {
        requireHttps: true,
        allowLoopbackHttp: true,
      }),
    ).toBeUndefined();
    expect(
      parseRemoteAgentManifest(
        JSON.stringify({
          url: "http://agent.example.test",
          auth: { type: "bearer", credentialRef: "TOKEN" },
        }),
        "remote-agents/insecure.json",
      ),
    ).toBeNull();
    expect(
      parseRemoteAgentManifest(
        JSON.stringify({
          url: "https://agent.example.test",
          auth: {
            type: "oauth-client-credentials",
            tokenUrl: "http://login.example.test/token",
            clientId: "client",
            clientSecretRef: "SECRET",
          },
        }),
        "remote-agents/insecure-oauth.json",
      ),
    ).toBeNull();
    expect(
      parseRemoteAgentManifest(
        JSON.stringify({
          url: "http://127.0.0.1:8787",
          cardUrl: "http://127.0.0.1:8787/card",
          auth: { type: "bearer", credentialRef: "TOKEN" },
        }),
        "remote-agents/local.json",
      ),
    ).toMatchObject({ url: "http://127.0.0.1:8787" });
  });

  it("keeps markdown agents classified as local custom agents", () => {
    expect(isRemoteAgentPath("agents/researcher.md")).toBe(false);
    expect(getResourceKind("agents/researcher.md")).toBe("agent");
  });

  it("classifies agent-pack skills without treating reference files as agents", () => {
    expect(isSkillPath("agents/researcher/skills/interviews/SKILL.md")).toBe(
      true,
    );
    expect(
      getSkillNameFromPath("agents/researcher/skills/interviews/SKILL.md"),
    ).toBe("interviews");
    expect(
      getResourceKind("agents/researcher/skills/interviews/SKILL.md"),
    ).toBe("skill");
    expect(getResourceKind("agents/researcher/context/brief.md")).toBe("file");
    expect(getResourceKind("agents/researcher.md")).toBe("agent");
  });

  it("finds the folder a skill's SKILL.md stands for", () => {
    expect(skillFolderFromPath("skills/review/SKILL.md")).toBe(
      "skills/review/",
    );
    expect(skillFolderFromPath("skills/team/review/SKILL.md")).toBe(
      "skills/team/review/",
    );
    expect(
      skillFolderFromPath("agents/researcher/skills/interviews/SKILL.md"),
    ).toBe("agents/researcher/skills/interviews/");
    const withoutFolder = [
      "skills/review.md",
      "skills/SKILL.md",
      "skills/review/SKILL.md.bak",
      "skills/review/notes.md",
      "trash/skills/id-1/skills/review/SKILL.md",
      "agents/skills/review/SKILL.md",
      "agents/a/b/skills/review/SKILL.md",
    ];
    expect(
      withoutFolder.filter((path) => skillFolderFromPath(path) !== null),
    ).toEqual([]);
  });
});

describe("setFrontmatterField", () => {
  const content = [
    "---",
    "name: release",
    "description: Ship safely",
    "allowed-tools:",
    "  - Read",
    "  - Bash(npm test *)",
    "metadata:",
    "  owner: docs",
    "",
    "user-invocable: true",
    "---",
    "# Body",
    "",
  ].join("\n");

  function edit(key: string, value: string | undefined, source = content) {
    const parsed = parseFrontmatter(source);
    if (!parsed) throw new Error("expected frontmatter");
    const updated = setFrontmatterField(parsed, key, value);
    return updated.raw + updated.body;
  }

  it("changes one field and keeps lists, maps and spacing as written", () => {
    expect(edit("user-invocable", "false")).toBe(
      content.replace("user-invocable: true", "user-invocable: false"),
    );
    expect(edit("name", "release-notes")).toBe(
      content.replace("name: release", "name: release-notes"),
    );
  });

  it("adds a missing field before the closing fence", () => {
    expect(edit("disable-model-invocation", "true")).toBe(
      content.replace(
        "user-invocable: true\n---",
        "user-invocable: true\ndisable-model-invocation: true\n---",
      ),
    );
  });

  it("removes a field, list lines included", () => {
    expect(edit("allowed-tools", undefined)).toBe(
      content.replace("allowed-tools:\n  - Read\n  - Bash(npm test *)\n", ""),
    );
    expect(edit("missing", undefined)).toBe(content);
  });

  it("keeps Windows line endings", () => {
    const crlf = "---\r\nname: a\r\nmodel: inherit\r\n---\r\nBody";
    expect(edit("name", "b", crlf)).toBe(
      "---\r\nname: b\r\nmodel: inherit\r\n---\r\nBody",
    );
  });

  it("refreshes fields to match the new text", () => {
    const parsed = parseFrontmatter(content);
    if (!parsed) throw new Error("expected frontmatter");
    const updated = setFrontmatterField(parsed, "user-invocable", "false");
    expect(
      updated.fields.find((field) => field.key === "user-invocable")?.value,
    ).toBe("false");
  });
});

describe("parseFrontmatterBoolean", () => {
  it("reads the yes/no spellings Claude Code accepts", () => {
    expect(parseFrontmatterBoolean("Yes")).toBe(true);
    expect(parseFrontmatterBoolean("off")).toBe(false);
    expect(parseFrontmatterBoolean("0")).toBe(false);
    expect(parseFrontmatterBoolean(undefined)).toBeUndefined();
    expect(parseFrontmatterBoolean("perhaps")).toBeUndefined();
  });
});
