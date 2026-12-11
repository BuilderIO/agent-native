import { describe, expect, it } from "vitest";

import type { ActionRunContext } from "../../action.js";
import {
  createResourceSuggestion,
  createResourceSuggestionProposal,
  decideResourceSuggestion,
  decideResourceSuggestionProposal,
  getResourceSuggestion,
  getResourceSuggestionProposalByCreationKey,
  listResourceSuggestions,
  reopenResourceSuggestion,
  updateResourceSuggestion,
} from "./actions.js";
import type { ResourceSuggestion } from "./types.js";

const resource = { resourceType: "document", resourceId: "doc-1" };
const suggestion = { id: "s-1", ...resource } as ResourceSuggestion;

describe("suggestion change events", () => {
  it("name the resource a new suggestion is on", () => {
    expect(
      createResourceSuggestion.changeResource?.(resource as never, {} as never),
    ).toEqual(resource);
    expect(
      createResourceSuggestionProposal.changeResource?.(
        resource as never,
        {} as never,
      ),
    ).toEqual(resource);
  });

  it("name the resource of an amended or decided suggestion from its result", () => {
    expect(
      updateResourceSuggestion.changeResource?.(
        { id: "s-1" } as never,
        suggestion as never,
      ),
    ).toEqual(resource);
    expect(
      decideResourceSuggestion.changeResource?.(
        { id: "s-1" } as never,
        { suggestion } as never,
      ),
    ).toEqual(resource);
    expect(
      decideResourceSuggestionProposal.changeResource?.(
        { proposalId: "p-1" } as never,
        { suggestions: [suggestion] } as never,
      ),
    ).toEqual(resource);
    expect(
      reopenResourceSuggestion.changeResource?.(
        { id: "s-1" } as never,
        { suggestion } as never,
      ),
    ).toEqual(resource);
  });

  it("name nothing when a decision returns no suggestion", () => {
    expect(
      decideResourceSuggestion.changeResource?.(
        { id: "s-1" } as never,
        {} as never,
      ),
    ).toBeNull();
    expect(
      decideResourceSuggestionProposal.changeResource?.(
        { proposalId: "p-1" } as never,
        { suggestions: [] } as never,
      ),
    ).toBeNull();
  });

  it("name nothing, without throwing, when a failed call has no result", () => {
    for (const action of [
      updateResourceSuggestion,
      decideResourceSuggestion,
      decideResourceSuggestionProposal,
      reopenResourceSuggestion,
    ]) {
      expect(
        action.changeResource?.({} as never, undefined as never),
      ).toBeNull();
    }
  });
});

describe("suggestion actions over MCP", () => {
  it.each([
    ["create-resource-suggestion", createResourceSuggestion],
    ["create-resource-suggestion-proposal", createResourceSuggestionProposal],
    ["get-resource-suggestion", getResourceSuggestion],
    [
      "get-resource-suggestion-proposal-by-creation-key",
      getResourceSuggestionProposalByCreationKey,
    ],
    ["list-resource-suggestions", listResourceSuggestions],
    ["update-resource-suggestion", updateResourceSuggestion],
  ] as const)(
    "serves %s to outside agents unlisted, through tool search",
    (_name, action) => {
      expect(action.mcpTool).toBe("search");
    },
  );

  it.each([
    ["decide-resource-suggestion", decideResourceSuggestion],
    ["decide-resource-suggestion-proposal", decideResourceSuggestionProposal],
    ["reopen-resource-suggestion", reopenResourceSuggestion],
  ] as const)(
    "serves %s unlisted, and asks only outside agents to approve it",
    async (_name, action) => {
      expect(action.mcpTool).toBe("search");
      const approves = action.needsApproval as (
        args: unknown,
        ctx?: ActionRunContext,
      ) => boolean | Promise<boolean>;
      expect(await approves({}, { caller: "tool" } as ActionRunContext)).toBe(
        false,
      );
      expect(await approves({}, { caller: "mcp" } as ActionRunContext)).toBe(
        true,
      );
    },
  );
});
