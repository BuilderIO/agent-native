import {
  expect,
  test,
  type APIRequestContext,
  type Page,
  type Response,
} from "@playwright/test";

import { DESIGN_TOKEN_IMPORT_MAX_TOTAL_BYTES } from "../shared/design-token-import-limits";
import { e2eBaseURL } from "./base-url";
import { FIXTURE_HTML } from "./global-setup";
import { gotoEditor, postUiAction, toastLocator } from "./helpers";

let designId: string;
let baseURLForActions: string;

async function postAction(
  request: APIRequestContext,
  actionName: string,
  input: Record<string, unknown>,
): Promise<any> {
  const response = await request.post(
    `${baseURLForActions}/_agent-native/actions/${actionName}`,
    {
      data: input,
      headers: { "Content-Type": "application/json" },
    },
  );
  if (!response.ok()) {
    throw new Error(
      `${actionName} failed: ${response.status()} ${await response.text()}`,
    );
  }
  return response.json();
}

async function waitForAction(
  page: Page,
  actionName: string,
  trigger: () => Promise<void>,
): Promise<Response> {
  const responsePromise = page.waitForResponse(
    (response) =>
      response.url().includes(`/_agent-native/actions/${actionName}`) &&
      response.request().method() !== "OPTIONS",
    { timeout: 20_000 },
  );
  await trigger();
  const response = await responsePromise;
  expect(
    response.ok(),
    `${actionName} failed: ${response.status()} ${await response.text()}`,
  ).toBe(true);
  return response;
}

test.beforeAll(async ({ request }, workerInfo) => {
  baseURLForActions =
    (workerInfo.project.use.baseURL as string | undefined) ?? e2eBaseURL();

  const created = await postAction(request, "create-design", {
    title: "E2E Token File Import",
    projectType: "prototype",
  });
  designId = created?.id ?? created?.data?.id ?? created?.design?.id;
  if (!designId) {
    throw new Error(
      `create-design did not return an id: ${JSON.stringify(created)}`,
    );
  }

  await postAction(request, "create-file", {
    designId,
    filename: "index.html",
    content: FIXTURE_HTML,
    fileType: "html",
  });
});

test.afterAll(async ({ request }) => {
  if (!designId) return;
  await postUiAction(request, baseURLForActions, "delete-design", {
    id: designId,
  }).catch(() => {});
});

test.beforeEach(async ({ page }) => {
  await gotoEditor(page, designId);
});

// oracle-change: the Library tab is named Tokens now
test("token file import continues after an oversized selection", async ({
  page,
}) => {
  await page.getByRole("tab", { name: "Tokens", exact: true }).click();
  await page
    .getByRole("button", { name: "Import tokens", exact: true })
    .click();
  const fileChooserPromise = page.waitForEvent("filechooser");
  await page.getByRole("menuitem", { name: "CSS or Tailwind file…" }).click();
  const fileChooser = await fileChooserPromise;

  const response = await waitForAction(page, "import-design-tokens", () =>
    fileChooser.setFiles([
      {
        name: "too-large.css",
        mimeType: "text/css",
        buffer: Buffer.alloc(DESIGN_TOKEN_IMPORT_MAX_TOTAL_BYTES + 1, " "),
      },
      {
        name: "tokens.css",
        mimeType: "text/css",
        buffer: Buffer.from(":root { --color-upload: #aabbcc; }"),
      },
    ]),
  );

  expect(response.request().postDataJSON()).toMatchObject({
    source: "files",
    files: [
      {
        filename: "tokens.css",
        content: ":root { --color-upload: #aabbcc; }",
      },
    ],
  });
  const toast = toastLocator(page).filter({
    hasText: "Imported 1 tokens",
  });
  await expect(toast).toContainText("files: 1");
});

test("DTCG JSON import updates the token list and shows success feedback", async ({
  page,
}) => {
  await page.getByRole("tab", { name: "Tokens", exact: true }).click();
  await page
    .getByRole("button", { name: "Import tokens", exact: true })
    .click();
  const fileChooserPromise = page.waitForEvent("filechooser");
  await page.getByRole("menuitem", { name: "DTCG file…" }).click();
  const fileChooser = await fileChooserPromise;

  await waitForAction(page, "import-design-tokens", () =>
    fileChooser.setFiles({
      name: "tokens.json",
      mimeType: "application/json",
      buffer: Buffer.from(
        JSON.stringify({
          color: { primary: { $type: "color", $value: "#2563eb" } },
        }),
      ),
    }),
  );

  await expect(
    page.getByText("Imported 1 tokens", { exact: true }),
  ).toBeVisible();
  // oracle-change: token rows are named by their CSS name and the swatch trigger sits in an aria-hidden slot, so the row and its imported value are asserted instead.
  const row = page.getByRole("treeitem", {
    name: "color-primary",
    exact: true,
  });
  await expect(row).toBeVisible();
  await expect(
    row.getByRole("button", { name: "Value of color-primary", exact: true }),
  ).toHaveText("#2563eb");
});
