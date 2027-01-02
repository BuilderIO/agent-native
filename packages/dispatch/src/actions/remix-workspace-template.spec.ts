import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  isLocalAppCreationRuntime: vi.fn(() => process.env.NODE_ENV !== "production"),
  scaffoldWorkspaceAppFromTemplate: vi.fn(),
  startWorkspaceAppCreation: vi.fn(),
  recordAudit: vi.fn(),
}));

vi.mock("../server/lib/app-creation-store.js", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("../server/lib/app-creation-store.js")
    >();
  return {
    builderManagedCreationResult: actual.builderManagedCreationResult,
    resolvedBuilderWorkspaceUrl: actual.resolvedBuilderWorkspaceUrl,
    isLocalAppCreationRuntime: mocks.isLocalAppCreationRuntime,
    scaffoldWorkspaceAppFromTemplate: mocks.scaffoldWorkspaceAppFromTemplate,
    startWorkspaceAppCreation: mocks.startWorkspaceAppCreation,
  };
});

vi.mock("../server/lib/dispatch-store.js", () => ({
  recordAudit: mocks.recordAudit,
}));

import action from "./remix-workspace-template.js";

describe("remix-workspace-template action", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.recordAudit.mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("links a Builder-linked workspace to Builder instead of scaffolding", async () => {
    vi.stubEnv("BUILDER_WORKSPACE_PROJECT_ID", "ws-123");
    vi.stubEnv("BUILDER_APP_HOST", "https://builder.io");

    const result = await action.run({ templateId: "mail" } as never);

    expect(result).toMatchObject({
      mode: "builder-managed",
      url: "https://builder.io/app/workspaces/ws-123",
    });
    expect(mocks.scaffoldWorkspaceAppFromTemplate).not.toHaveBeenCalled();
    expect(mocks.startWorkspaceAppCreation).not.toHaveBeenCalled();
  });

  it("preserves beta.builder.io and local non-builder.io workspace origins", async () => {
    vi.stubEnv("BUILDER_WORKSPACE_PROJECT_ID", "ws-123");
    vi.stubEnv("BUILDER_API_HOST", "https://api.beta.builder.io");

    const betaResult = await action.run({ templateId: "mail" } as never);
    expect(betaResult).toMatchObject({
      mode: "builder-managed",
      url: "https://beta.builder.io/app/workspaces/ws-123",
    });

    vi.stubEnv("BUILDER_APP_HOST", "http://localhost:1234");
    const localResult = await action.run({ templateId: "mail" } as never);
    expect(localResult).toMatchObject({
      mode: "builder-managed",
      url: "http://localhost:1234/app/workspaces/ws-123",
    });
  });

  it("scaffolds the curated source template in local app-creation runtime", async () => {
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("NETLIFY", "");
    mocks.scaffoldWorkspaceAppFromTemplate.mockResolvedValue({
      appId: "mail-remix",
      template: "mail",
      output: "scaffolded",
    });

    const result = await action.run({
      templateId: "mail",
      appId: "mail-remix",
      description: "A private support inbox.",
    });

    expect(mocks.scaffoldWorkspaceAppFromTemplate).toHaveBeenCalledWith({
      template: "mail",
      appId: "mail-remix",
    });
    expect(mocks.startWorkspaceAppCreation).not.toHaveBeenCalled();
    expect(result).toEqual(
      expect.objectContaining({
        appId: "mail-remix",
        sourceTemplate: expect.objectContaining({
          id: "mail",
          template: "mail",
          setupNote: expect.any(String),
        }),
      }),
    );
    expect(mocks.recordAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "workspace-app.remix-requested",
        targetId: "mail-remix",
        metadata: expect.objectContaining({ sourceTemplate: "mail" }),
      }),
    );
  });

  it("normalizes a human-friendly app name before scaffolding", async () => {
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("NETLIFY", "");
    mocks.scaffoldWorkspaceAppFromTemplate.mockResolvedValue({
      appId: "customer-portal",
      template: "mail",
      output: "scaffolded",
    });

    await action.run({
      templateId: "mail",
      appId: "Customer Portal",
    });

    expect(mocks.scaffoldWorkspaceAppFromTemplate).toHaveBeenCalledWith({
      template: "mail",
      appId: "customer-portal",
    });
  });

  it("rejects names that normalize to an empty app id", async () => {
    await expect(
      action.run({ templateId: "mail", appId: "---" }),
    ).rejects.toThrow(
      "Use a non-reserved app id with lowercase letters, numbers, and hyphens.",
    );
    expect(mocks.scaffoldWorkspaceAppFromTemplate).not.toHaveBeenCalled();
  });

  it("starts a hosted private app without copying data or secrets", async () => {
    vi.stubEnv("NODE_ENV", "production");
    mocks.startWorkspaceAppCreation.mockResolvedValue({
      mode: "builder",
      appId: "calendar-remix",
      status: "processing",
    });

    const result = await action.run({
      templateId: "calendar",
      description: "A private scheduling workflow.",
    });

    expect(mocks.scaffoldWorkspaceAppFromTemplate).not.toHaveBeenCalled();
    expect(mocks.startWorkspaceAppCreation).toHaveBeenCalledWith(
      expect.objectContaining({
        appId: "calendar-remix",
        template: "calendar",
        description: "A private scheduling workflow.",
        prompt: expect.stringContaining(
          "private workspace app from a curated first-party template",
        ),
      }),
    );
    const prompt = mocks.startWorkspaceAppCreation.mock.calls[0][0].prompt;
    expect(prompt).toContain("Source template: Calendar (calendar)");
    expect(prompt).toContain("Never copy source-app data");
    expect(prompt).toContain("secrets");
    expect(result).toEqual(
      expect.objectContaining({
        mode: "builder",
        sourceTemplate: expect.objectContaining({ id: "calendar" }),
      }),
    );
  });

  it("rejects templates outside the curated catalog before creating an app", async () => {
    await expect(
      action.run({ templateId: "not-a-curated-template", appId: null }),
    ).rejects.toThrow(
      'Unknown curated workspace template "not-a-curated-template".',
    );
    expect(mocks.scaffoldWorkspaceAppFromTemplate).not.toHaveBeenCalled();
    expect(mocks.startWorkspaceAppCreation).not.toHaveBeenCalled();
  });
});
