import { describe, expect, it } from "vitest";

import {
  buildChatFirstAppCreationPrompt,
  titleFromChatFirstAppPrompt,
} from "./chat-first-app-creation.js";
import { getWorkspaceAppIdValidationError } from "./workspace-app-id.js";

const baseInput = {
  appId: "quality",
  prompt: "Build a quality dashboard",
  selectedKeys: [],
  selectedResources: [],
  vaultAccessMode: "manual" as const,
};

describe("buildChatFirstAppCreationPrompt", () => {
  it("tells the agent to keep the router basename call for the default mount", () => {
    expect(buildChatFirstAppCreationPrompt(baseInput)).toContain(
      "- Keep the configureClientRouterBasename() call in app/entry.client.tsx so /quality hydrates correctly.",
    );
  });

  it("uses a custom mount path in the router basename instruction", () => {
    expect(
      buildChatFirstAppCreationPrompt({ ...baseInput, mountPath: "/qa" }),
    ).toContain(
      "- Keep the configureClientRouterBasename() call in app/entry.client.tsx so /qa hydrates correctly.",
    );
  });
});

describe("titleFromChatFirstAppPrompt", () => {
  it.each([
    [
      "Build a release notes tracker where team members can draft, review, and publish release notes for each sprint",
      "release-notes-tracker",
    ],
    ["Build a quality dashboard", "quality-dashboard"],
    ["I want an app that tracks my expenses", "tracks-expenses"],
    [
      "Create a simple CRM for our sales team with deal stages",
      "crm-for-sales-team",
    ],
    ["Please make a tool to track customer feedback", "tool-to-track-customer"],
    ["Recipe box. Store recipes and plan meals.", "recipe-box"],
    ["2025 budget planner", "budget-planner"],
    ["Build a Node.js dashboard for deploys", "node-js-dashboard-for-deploys"],
    ["Build a v2.5 roadmap tool", "v2-5-roadmap-tool"],
    ["Build a to-do list for my family", "to-do-list-for-family"],
    ["Build an app for the team", "team-app"],
    ["Créer une application de suivi des dépenses", "creer-une-de-suivi"],
    ["Can you build me an app? It should track expenses.", "track-expenses"],
    ["Build the vault", "vault-app"],
    ["I want a new app", "untitled-app"],
    ["Make an app", "untitled-app"],
  ])("names %j as %j", (prompt, appId) => {
    expect(titleFromChatFirstAppPrompt(prompt)).toBe(appId);
  });

  it("never cuts a word or leaves a trailing hyphen", () => {
    const appId = titleFromChatFirstAppPrompt(
      "Internationalization localization synchronization orchestration dashboard",
    );
    expect(appId).toBe("internationalization-localization");
    expect(appId).toMatch(/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/);
  });

  it("never suggests a reserved workspace route", () => {
    for (const prompt of [
      "Build a new app",
      "Build the vault",
      "Make an app",
    ]) {
      expect(
        getWorkspaceAppIdValidationError(titleFromChatFirstAppPrompt(prompt)),
      ).toBeNull();
    }
  });
});
