import { H3 } from "h3";
import { describe, expect, it } from "vitest";

import getDocument from "./get-document";
import moveDocument from "./move-document";
import suggestDocumentEdit from "./suggest-document-edit";

async function callOverRoute(
  name: string,
  action: unknown,
  method: "GET" | "POST",
) {
  const { mountActionRoutes } = await import("@agent-native/core/server");
  const h3 = new H3();
  mountActionRoutes(
    { h3, hooks: { hook: () => {} } },
    { [name]: action as never },
    {
      appId: "content",
      getOwnerFromEvent: async () => "owner@example.com",
      resolveOrgId: async () => "org-1",
    },
  );
  const response = await h3.fetch(
    new Request(`https://content.example.test/_agent-native/actions/${name}`, {
      method,
      ...(method === "POST"
        ? {
            headers: { "content-type": "application/json" },
            body: JSON.stringify({}),
          }
        : {}),
    }),
  );
  return { status: response.status, body: await response.json() };
}

describe("a call that leaves out a page ID", () => {
  it("gets get-document's 400 and message over the action route", async () => {
    const { status, body } = await callOverRoute(
      "get-document",
      getDocument,
      "GET",
    );

    expect(status).toBe(400);
    expect(body).toMatchObject({
      error: "--id is required",
      errorCode: "action_invalid_parameters",
    });
  });

  it("gets move-document's 400 and message over the action route", async () => {
    const { status, body } = await callOverRoute(
      "move-document",
      moveDocument,
      "POST",
    );

    expect(status).toBe(400);
    expect(body).toMatchObject({
      error: "--id is required",
      errorCode: "action_invalid_parameters",
    });
  });

  it("gets a typed 400 from suggest-document-edit, which agents call over MCP", async () => {
    await expect(
      suggestDocumentEdit.run({ find: "old", replace: "new" } as never),
    ).rejects.toMatchObject({
      message: "--id is required",
      statusCode: 400,
      errorCode: "action_invalid_parameters",
    });
    await expect(
      suggestDocumentEdit.run({ id: "page-1", replace: "new" } as never),
    ).rejects.toMatchObject({
      message: "--find is required",
      statusCode: 400,
      errorCode: "action_invalid_parameters",
    });
  });
});
