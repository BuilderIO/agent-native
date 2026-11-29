import type { Browser, Page, Route } from "@playwright/test";

type Options = {
  app: string;
  appBase: string;
  primaryPage: Page;
  slots: [string, string];
  email: (slot: string) => string;
  signIn: (page: Page, slot: string) => Promise<void>;
  record: (label: string, fn: () => Promise<void>) => Promise<void>;
  screenshot: (page: Page, name: string) => Promise<void>;
};

type Fixture = {
  id: string;
  title: string;
  contentJson?: string;
  notes?: string;
};
type ActionBody = { page?: Fixture; note?: Fixture };
type ActionResult = { status: number; json: ActionBody | null };

async function action(
  page: Page,
  base: string,
  name: string,
  input: Record<string, unknown>,
  method: "GET" | "POST" = "POST",
): Promise<ActionResult> {
  return page.evaluate(
    async ({ base, name, input, method }) => {
      if (method === "POST") {
        const capability = await fetch(`${base}/_agent-native/ui-capability`, {
          credentials: "same-origin",
        });
        if (!capability.ok) throw new Error("UI capability unavailable");
      }
      const query = new URLSearchParams(
        Object.entries(input).map(([key, value]) => [key, String(value)]),
      );
      const url = `${base}/_agent-native/actions/${name}${method === "GET" ? `?${query}` : ""}`;
      const response = await fetch(url, {
        method,
        credentials: "same-origin",
        ...(method === "POST"
          ? {
              headers: {
                "Content-Type": "application/json",
                "X-Agent-Native-Frontend": "1",
              },
              body: JSON.stringify(input),
            }
          : {}),
      });
      const json: ActionBody = await response.json();
      return { status: response.status, json };
    },
    { base, name, input, method },
  );
}

async function requiredAction(
  page: Page,
  base: string,
  name: string,
  input: Record<string, unknown>,
  method: "GET" | "POST" = "POST",
) {
  const result = await action(page, base, name, input, method);
  if (result.status !== 200 || !result.json)
    throw new Error(`${name} returned HTTP ${result.status}`);
  return result.json;
}

export async function runSharedObject(browser: Browser, opts: Options) {
  if (opts.app !== "content-2" && opts.app !== "meeting-notes-2")
    throw new Error("Shared-object QA does not support this app");
  if (
    opts.slots[0] === opts.slots[1] ||
    opts.email(opts.slots[0]).toLowerCase() ===
      opts.email(opts.slots[1]).toLowerCase()
  )
    throw new Error("Shared-object QA requires two distinct identities");
  const contexts: Awaited<ReturnType<Browser["newContext"]>>[] = [];
  const failures: string[] = [];
  try {
    const a = opts.primaryPage;
    const aContext = a.context();
    const bContext = await browser.newContext({ serviceWorkers: "block" });
    contexts.push(bContext);
    const b = await bContext.newPage();
    await opts.record("shared object: sign in peer user", async () => {
      await opts.signIn(b, opts.slots[1]);
    });
    const content = opts.app === "content-2";
    const resourceType = content ? "content-2-page" : "meeting-document";
    const update = content ? "update-content-page" : "update-meeting-note";
    const read = content ? "get-content-page" : "get-meeting-note";
    const inputFor = (id: string) =>
      content ? { pageId: id } : { id, includeTrashed: true };
    const share = (id: string) => ({
      resourceType,
      resourceId: id,
      principalType: "user",
      principalId: opts.email(opts.slots[0]),
    });

    for (const scenario of ["delete", "revoke", "downgrade"] as const) {
      try {
        await opts.record(`shared object: ${scenario}`, async () => {
          const title = `qa-tmp-shared-${crypto.randomUUID()}`;
          const draft = `${title}-draft`;
          const body = `qa-body-${crypto.randomUUID()}`;
          let id: string | undefined;
          let trashed = false;
          let held: Route | undefined;
          let release: (() => void) | undefined;
          let unblock: (() => void) | undefined;
          let scenarioError: Error | undefined;
          try {
            const created = await requiredAction(
              b,
              opts.appBase,
              content ? "create-content-page" : "create-meeting-note",
              content
                ? { title, contentMarkdown: body }
                : { title, visibility: "private" },
            );
            id = content ? created.page?.id : created.note?.id;
            if (!id) throw new Error("Fixture creation returned no id");
            if (!content)
              await requiredAction(b, opts.appBase, update, {
                id,
                notes: body,
              });
            const before = await requiredAction(
              b,
              opts.appBase,
              read,
              inputFor(id),
              "GET",
            );
            let original = content ? before.page : before.note;
            if (!original || original.title !== title)
              throw new Error("Fixture title mismatch");
            await requiredAction(b, opts.appBase, "share-resource", {
              ...share(id),
              role: "editor",
              notify: false,
            });
            await a.goto(
              `${opts.appBase}/${content ? "page" : "meeting"}/${encodeURIComponent(id)}`,
              { waitUntil: "domcontentloaded", timeout: 60_000 },
            );
            const field = content
              ? a.locator('textarea[role="heading"]').first()
              : a.locator("textarea.meeting-editor-title").first();
            await field.waitFor({ state: "visible", timeout: 30_000 });
            const baselineTitle = `${title}-control`;
            const [baselineResponse] = await Promise.all([
              a.waitForResponse(
                (res) =>
                  res.url().endsWith(`/_agent-native/actions/${update}`) &&
                  res.request().method() === "POST",
                { timeout: 30_000 },
              ),
              (async () => {
                await field.fill(baselineTitle);
                await field.press("Tab");
              })(),
            ]);
            if (baselineResponse.status() !== 200)
              throw new Error(
                "Control edit failed before the conflicting mutation",
              );
            const baseline = await requiredAction(
              b,
              opts.appBase,
              read,
              inputFor(id),
              "GET",
            );
            original = content ? baseline.page : baseline.note;
            if (!original || original.title !== baselineTitle)
              throw new Error(
                "Control edit did not persist for the shared editor",
              );
            const captured = new Promise<void>((resolve) => {
              release = resolve;
            });
            const gate = new Promise<void>((resolve) => {
              unblock = resolve;
            });
            await aContext.route(
              `**/_agent-native/actions/${update}`,
              async (route) => {
                if (route.request().method() !== "POST")
                  return route.continue();
                if (!held) {
                  held = route;
                  release?.();
                }
                await gate;
                await route.continue();
              },
            );
            await field.fill(draft);
            await field.press("Tab");
            let timer: ReturnType<typeof setTimeout> | undefined;
            try {
              await Promise.race([
                captured,
                new Promise<never>((_, reject) => {
                  timer = setTimeout(
                    () =>
                      reject(new Error("Timed out waiting for editor save")),
                    30_000,
                  );
                }),
              ]);
            } finally {
              if (timer) clearTimeout(timer);
            }
            if (scenario === "delete") {
              await requiredAction(
                b,
                opts.appBase,
                content ? update : "delete-meeting-note",
                content ? { pageId: id, isTrashed: true } : { id },
              );
              trashed = true;
            } else if (scenario === "revoke") {
              await requiredAction(
                b,
                opts.appBase,
                "unshare-resource",
                share(id),
              );
            } else {
              await requiredAction(b, opts.appBase, "share-resource", {
                ...share(id),
                role: "viewer",
                notify: false,
              });
            }
            const response = a.waitForResponse(
              (res) => res.request() === held?.request(),
              { timeout: 30_000 },
            );
            unblock?.();
            const denied = await response;
            await b.reload({ waitUntil: "domcontentloaded", timeout: 60_000 });
            const after = await requiredAction(
              b,
              opts.appBase,
              read,
              inputFor(id),
              "GET",
            );
            const saved = content ? after.page : after.note;
            if (
              saved?.title !== original.title ||
              (content
                ? saved.contentJson !== original.contentJson
                : saved.notes !== original.notes)
            )
              throw new Error("Owner's saved title or body changed");
            if (![403, 404, 409].includes(denied.status()))
              throw new Error(`Held save returned HTTP ${denied.status()}`);
            await opts.screenshot(a, `shared-${scenario}-save-response`);
            await a
              .locator(
                '[role="alert"], [data-sonner-toast], .meeting-save-status',
              )
              .filter({
                hasText:
                  /could(?: not|n.t) save|changes could not be saved|unsaved/i,
              })
              .first()
              .waitFor({ state: "visible", timeout: 30_000 });
            const retained =
              (await field.evaluateAll(
                (nodes, value) =>
                  nodes.some(
                    (node) =>
                      node instanceof HTMLTextAreaElement &&
                      node.value === value,
                  ),
                draft,
              )) ||
              (await a.getByText(draft, { exact: true }).first().isVisible());
            if (!retained)
              throw new Error(
                "Unsaved draft is not accessible after the rejected save",
              );
          } catch (error) {
            await opts.screenshot(a, `shared-${scenario}-failure`);
            scenarioError =
              error instanceof Error ? error : new Error(String(error));
          } finally {
            unblock?.();
            if (held) await held.abort().catch(() => undefined);
            await aContext.unroute(`**/_agent-native/actions/${update}`);
            if (id) {
              await opts.record(
                `shared object: ${scenario} cleanup`,
                async () => {
                  await a.goto(`${opts.appBase}/`, {
                    waitUntil: "domcontentloaded",
                    timeout: 60_000,
                  });
                  if (!trashed)
                    await requiredAction(
                      b,
                      opts.appBase,
                      content ? update : "delete-meeting-note",
                      content ? { pageId: id, isTrashed: true } : { id },
                    );
                  await requiredAction(
                    b,
                    opts.appBase,
                    content
                      ? "permanently-delete-content-page"
                      : "delete-meeting-note-permanently",
                    content ? { pageId: id, permanentlyDelete: true } : { id },
                  );
                },
              );
            }
          }
          if (scenarioError) throw scenarioError;
        });
      } catch (error) {
        failures.push(
          `${scenario}: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }
    if (failures.length) throw new Error(failures.join("; "));
  } finally {
    for (const context of contexts) await context.close();
  }
}
