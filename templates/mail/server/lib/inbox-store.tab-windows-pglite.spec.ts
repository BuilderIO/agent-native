import { inboxFilterAccepts } from "@shared/inbox-filters.js";
import { INBOX_MAX_PAGE_OFFSET } from "@shared/inbox-threads.js";
import { afterEach, describe, expect, it, vi } from "vitest";

const OWNER = "owner@example.com";
const ACCOUNTS = ["owner@example.com", "second@example.com"];
const AI_LABEL_ID = "Label_ai";

// Deterministic rows that cover every built-in tab rule: AI-important labels
// (by Gmail id), automated senders, promotions categories, unread counts,
// archived rows, and latestDate ties that exercise the id tie-breakers.
function syntheticRows(count: number) {
  let seed = 7;
  const next = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  const labelChoices = [
    ["CATEGORY_PERSONAL"],
    [],
    [AI_LABEL_ID],
    ["Label_work"],
    ["CATEGORY_PROMOTIONS"],
    ["CATEGORY_UPDATES", "Label_work"],
    [AI_LABEL_ID, "CATEGORY_PROMOTIONS"],
    // Raw ids with no synced name: the in-memory path reads each as its own
    // name, so these spellings of the AI label must count as AI-important.
    ["agent_native_important"],
    ["AGENT-NATIVE-IMPORTANT"],
    ["Label/agent_native important"],
    ["agent-native-important", "CATEGORY_UPDATES"],
    // Near misses that must not count. A mapped AI id is a whole element: a
    // label that merely starts with it is not the AI label.
    ["Label_ai_extra"],
    ["Label_ai_2", "Label_work"],
    ["agent-native-importantx"],
    ["my_agent_native_important"],
  ];
  const base = Date.UTC(2026, 0, 1);
  return Array.from({ length: count }, (_, i) => {
    const account = ACCOUNTS[i % ACCOUNTS.length] ?? OWNER;
    const labels = labelChoices[Math.floor(next() * labelChoices.length)];
    const unread = next() < 0.4 ? 1 + Math.floor(next() * 2) : 0;
    return {
      id: `${OWNER}:${account}:thread-${i}`,
      ownerEmail: OWNER,
      accountEmail: account,
      threadId: `thread-${i}`,
      historyId: "1",
      inInbox: i === 0 || i === 3 || next() < 0.9 ? 1 : 0,
      isUnread: unread > 0 ? 1 : 0,
      isStarred: i % 5 === 3 ? 1 : 0,
      isImportant: 0,
      isAutomated: i === 0 || i === 3 ? 2 : next() < 0.25 ? 1 : 0,
      latestDate: base + Math.floor(next() * 20) * 60_000,
      latestMessageId: `msg-${i}`,
      subject: `Subject ${i}`,
      snippet: `snippet ${i}`,
      fromName: "Sender",
      fromEmail: `sender${i % 7}@example.com`,
      toJson: "[]",
      labelIdsJson: JSON.stringify(["INBOX", ...labels]),
      messageIdsJson: JSON.stringify([`msg-${i}`]),
      messageCount: 1,
      unreadCount: unread,
      hasAttachments: 0,
      syncedAt: base,
      updatedAt: base,
    };
  });
}

describe("inbox tab windows match the in-memory partition in PGlite", () => {
  afterEach(async () => {
    const { closeDbExec } = await import("@agent-native/core/db");
    await closeDbExec();
    Reflect.deleteProperty(globalThis as object, "__agentNativePgliteClients");
    Reflect.deleteProperty(
      globalThis as object,
      "__agentNativePgliteProcessLocks",
    );
    Reflect.deleteProperty(
      globalThis as object,
      "__agentNativePgliteProcessExitCleanupRegistered",
    );
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("reclassifies only legacy rows in the newest 74 inbox conversations", async () => {
    vi.stubEnv("DATABASE_URL", "pglite:memory");
    const [{ default: initializeMailDb }, { getDb, schema }, store] =
      await Promise.all([
        import("../plugins/db.js"),
        import("../db/index.js"),
        import("./inbox-store.js"),
      ]);
    await initializeMailDb({});
    const rows = syntheticRows(120).map((row, index) => ({
      ...row,
      id: `legacy-${index}`,
      threadId: `legacy-${index}`,
      ownerEmail: OWNER,
      accountEmail: "owner@example.com",
      inInbox: 1,
      latestDate: index,
      isAutomated: index < 46 || index === 70 ? 0 : 2,
    }));
    await getDb().insert(schema.mailInboxThreads).values(rows);
    expect(
      await store.readRecentLegacyThreadIds(OWNER, "owner@example.com"),
    ).toEqual(["legacy-70"]);
    expect(
      await store.readRecentLegacyThreadIds(OWNER, "owner@example.com", true),
    ).toEqual([
      "legacy-70",
      ...Array.from({ length: 46 }, (_, i) => `legacy-${45 - i}`),
    ]);
  });

  it("returns the same counts, page, and previews for every built-in tab", async () => {
    vi.stubEnv("DATABASE_URL", "pglite:memory");
    const [{ default: initializeMailDb }, { getDb, schema }, store, tabs] =
      await Promise.all([
        import("../plugins/db.js"),
        import("../db/index.js"),
        import("./inbox-store.js"),
        import("./inbox-tabs-server.js"),
      ]);
    await initializeMailDb({});

    const rows = syntheticRows(240).map((row, index) =>
      index === 1
        ? {
            ...row,
            inInbox: 1,
            isAutomated: 0,
            messageCount: 2,
            labelIdsJson: JSON.stringify(["INBOX", "CATEGORY_PERSONAL"]),
          }
        : row,
    );
    expect(
      rows.some((row) => row.labelIdsJson.includes("CATEGORY_PERSONAL")),
    ).toBe(true);
    await getDb().insert(schema.mailInboxThreads).values(rows);
    const storedRows = await store.readInboxThreads(OWNER, {
      accountEmails: ACCOUNTS,
    });
    expect(
      storedRows.find((row) => row.threadId === "thread-1")?.isAutomated,
    ).toBeNull();

    const labelMapByAccount = new Map<string, Map<string, string>>([
      [
        ACCOUNTS[0],
        new Map([
          [AI_LABEL_ID, "agent-native-important"],
          ["Label_work", "Work"],
        ]),
      ],
      [ACCOUNTS[1], new Map([["Label_work", "Work"]])],
    ]);

    const configs = [
      {
        name: "default",
        config: {
          pinnedLabels: [],
          savedFilters: [],
          labelAliases: {},
          combineInbox: false,
          showAllTab: true,
        },
      },
      {
        name: "no All tab",
        config: {
          pinnedLabels: [],
          savedFilters: [],
          labelAliases: {},
          combineInbox: false,
          showAllTab: false,
        },
      },
      {
        name: "combined inbox",
        config: {
          pinnedLabels: [],
          savedFilters: [],
          labelAliases: {},
          combineInbox: true,
          showAllTab: true,
        },
      },
    ];

    for (const scenario of configs) {
      const labelNameById = new Map<string, string>();
      const resolved = tabs.resolveInboxTabs(scenario.config, labelNameById);
      for (const accountEmails of [ACCOUNTS, [ACCOUNTS[1]]]) {
        const memberRows = await store.readInboxThreads(OWNER, {
          accountEmails,
        });
        const items = memberRows.map((row) =>
          store.inboxRowToItem(row, labelMapByAccount.get(row.accountEmail)),
        );
        const byTab = tabs.partitionInboxItems(items, resolved);
        // Guards against a vacuous pass: every built-in tab must hold rows here.
        for (const tab of resolved) {
          expect((byTab.get(tab.id) ?? []).length).toBeGreaterThan(0);
        }

        const pageFilters = [
          "",
          "r=unread:is_checked",
          "r=starred:is_checked",
          "match=any&r=unread:is_checked&r=starred:is_checked",
          "r=starred:is_unchecked",
        ];
        const poolOf = (tabId: string, pageFilter: string) => {
          const pageAccepts = inboxFilterAccepts(pageFilter);
          const members = byTab.get(tabId) ?? [];
          return pageAccepts
            ? members.filter((item) =>
                pageAccepts({
                  unread: item.unreadCount > 0,
                  starred: item.isStarred,
                }),
              )
            : members;
        };
        for (const tab of resolved.filter(
          (candidate) => candidate.kind === "all" || candidate.kind === "inbox",
        )) {
          for (const pageFilter of pageFilters.slice(1)) {
            expect(poolOf(tab.id, pageFilter).length).toBeGreaterThan(0);
            expect(poolOf(tab.id, pageFilter).length).toBeLessThan(
              poolOf(tab.id, "").length,
            );
          }
        }
        for (const tab of resolved) {
          const pageLimit = 17;
          for (const pageFilter of pageFilters) {
            const pageAccepts = inboxFilterAccepts(pageFilter) ?? undefined;
            const pool = poolOf(tab.id, pageFilter);
            for (const offset of [0, 17, 34]) {
              const windows = await store.readInboxTabWindows({
                ownerEmail: OWNER,
                accountEmails,
                tabs: resolved,
                pageTabId: tab.id,
                pageOffset: offset,
                pageLimit,
                pageAccepts,
                previewLimit: 50,
              });
              const keyOf = (r: { accountEmail?: string; threadId: string }) =>
                `${r.accountEmail}:${r.threadId}`;

              for (const other of resolved) {
                const expected = byTab.get(other.id) ?? [];
                expect(
                  windows.counts.get(other.id),
                  `${scenario.name}/${other.id}`,
                ).toEqual({
                  total: expected.length,
                  unread: expected.filter((item) => item.unreadCount > 0)
                    .length,
                });
                expect(
                  windows.previews.get(other.id)?.map(keyOf),
                  `${scenario.name}/${other.id} preview`,
                ).toEqual(expected.slice(0, 50).map((item) => keyOf(item)));
              }

              expect(windows.pageTotal).toBe(pool.length);
              expect(
                windows.page.map(keyOf),
                `${scenario.name}/${tab.id} page offset ${offset} filter ${pageFilter}`,
              ).toEqual(
                pool
                  .slice(offset, offset + pageLimit)
                  .map((item) => keyOf(item)),
              );
            }
          }
        }
      }
    }
  }, 60_000);

  it("keeps deep pages bounded: past-count offsets are empty and the rank cap stays under the offset limit", async () => {
    vi.stubEnv("DATABASE_URL", "pglite:memory");
    const [{ default: initializeMailDb }, { getDb, schema }, store, core] =
      await Promise.all([
        import("../plugins/db.js"),
        import("../db/index.js"),
        import("./inbox-store.js"),
        import("@agent-native/core/db"),
      ]);
    await initializeMailDb({});
    await getDb().insert(schema.mailInboxThreads).values(syntheticRows(60));

    const exec = core.getDbExec();
    const originalExecute = exec.execute.bind(exec);
    const executed: Array<{ args: unknown[] }> = [];
    exec.execute = (async (query: { sql: string; args: unknown[] }) => {
      executed.push(query);
      return originalExecute(query);
    }) as typeof exec.execute;

    const tabs = [{ id: "__inbox_all__", kind: "all" }];
    const base = {
      ownerEmail: OWNER,
      accountEmails: ACCOUNTS,
      tabs,
      pageTabId: "__inbox_all__",
      previewLimit: 50,
    };

    const deep = await store.readInboxTabWindows({
      ...base,
      pageOffset: INBOX_MAX_PAGE_OFFSET - 10,
      pageLimit: 50,
    });
    expect(deep.page).toEqual([]);
    const inboxRows = await store.readInboxThreads(OWNER, {
      accountEmails: ACCOUNTS,
    });
    expect(deep.counts.get("__inbox_all__")?.total).toBe(inboxRows.length);
    expect(deep.previews.get("__inbox_all__")).toHaveLength(50);
    // The rank cap is offset + limit; at the deepest allowed page it must stay
    // at the offset limit plus one page, not grow with the table.
    const sent = executed.flatMap((query) =>
      query.args.filter((arg): arg is number => typeof arg === "number"),
    );
    expect(sent.length).toBeGreaterThan(0);
    expect(Math.max(...sent)).toBeLessThanOrEqual(INBOX_MAX_PAGE_OFFSET + 50);

    await expect(
      store.readInboxTabWindows({
        ...base,
        pageOffset: INBOX_MAX_PAGE_OFFSET + 1,
        pageLimit: 50,
      }),
    ).rejects.toThrow(/readable range/);
    // The cap itself is not readable; the last readable offset is.
    await expect(
      store.readInboxTabWindows({
        ...base,
        pageOffset: INBOX_MAX_PAGE_OFFSET,
        pageLimit: 50,
      }),
    ).rejects.toThrow(/readable range/);
    await expect(
      store.readInboxTabWindows({
        ...base,
        pageOffset: INBOX_MAX_PAGE_OFFSET - 1,
        pageLimit: 50,
      }),
    ).resolves.toMatchObject({ page: [] });
    exec.execute = originalExecute as typeof exec.execute;
  }, 60_000);

  it("splits the window's groups by Starred only when the page filter reads Starred", async () => {
    vi.stubEnv("DATABASE_URL", "pglite:memory");
    const [{ default: initializeMailDb }, { getDb, schema }, store, core] =
      await Promise.all([
        import("../plugins/db.js"),
        import("../db/index.js"),
        import("./inbox-store.js"),
        import("@agent-native/core/db"),
      ]);
    await initializeMailDb({});
    await getDb().insert(schema.mailInboxThreads).values(syntheticRows(60));

    const exec = core.getDbExec();
    const originalExecute = exec.execute.bind(exec);
    const executed: string[] = [];
    exec.execute = (async (query: { sql: string; args: unknown[] }) => {
      executed.push(query.sql);
      return originalExecute(query);
    }) as typeof exec.execute;

    const readsStarred = async (pageFilter: string) => {
      executed.length = 0;
      await store.readInboxTabWindows({
        ownerEmail: OWNER,
        accountEmails: ACCOUNTS,
        tabs: [{ id: "__inbox_all__", kind: "all" }],
        pageTabId: "__inbox_all__",
        pageOffset: 0,
        pageLimit: 20,
        pageAccepts: inboxFilterAccepts(pageFilter) ?? undefined,
        previewLimit: 20,
      });
      expect(executed).toHaveLength(1);
      return executed.some((sql) => sql.includes("is_starred"));
    };

    try {
      expect(await readsStarred("")).toBe(false);
      expect(await readsStarred("r=unread:is_checked")).toBe(false);
      expect(await readsStarred("r=starred:is_checked")).toBe(true);
      expect(
        await readsStarred(
          "match=any&r=unread:is_checked&r=starred:is_unchecked",
        ),
      ).toBe(true);
    } finally {
      exec.execute = originalExecute as typeof exec.execute;
    }
  }, 60_000);

  it("skips inactive-tab previews when previewLimit is 0 while keeping exact tab counts and page rows in one statement", async () => {
    vi.stubEnv("DATABASE_URL", "pglite:memory");
    const [
      { default: initializeMailDb },
      { getDb, schema },
      store,
      tabs,
      core,
    ] = await Promise.all([
      import("../plugins/db.js"),
      import("../db/index.js"),
      import("./inbox-store.js"),
      import("./inbox-tabs-server.js"),
      import("@agent-native/core/db"),
    ]);
    await initializeMailDb({});
    await getDb().insert(schema.mailInboxThreads).values(syntheticRows(120));

    const resolved = tabs.resolveInboxTabs(
      {
        pinnedLabels: [],
        savedFilters: [],
        labelAliases: {},
        combineInbox: false,
        showAllTab: true,
      },
      new Map(),
    );
    const memberRows = await store.readInboxThreads(OWNER, {
      accountEmails: ACCOUNTS,
    });
    const byTab = tabs.partitionInboxItems(
      memberRows.map((row) => store.inboxRowToItem(row, undefined)),
      resolved,
    );

    const exec = core.getDbExec();
    const originalExecute = exec.execute.bind(exec);
    let statements = 0;
    let returnedRows = 0;
    exec.execute = (async (query: { sql: string; args: unknown[] }) => {
      statements += 1;
      const result = await originalExecute(query);
      returnedRows += result.rows.length;
      return result;
    }) as typeof exec.execute;

    try {
      const allPage = await store.readInboxTabWindows({
        ownerEmail: OWNER,
        accountEmails: ACCOUNTS,
        tabs: resolved,
        pageTabId: "__inbox_all__",
        pageOffset: 0,
        pageLimit: 10,
        previewLimit: 0,
      });
      expect(statements).toBe(1);
      expect(returnedRows).toBe(10);
      expect(allPage.previews.size).toBe(0);
      expect(allPage.page.map((r) => r.threadId)).toEqual(
        (byTab.get("__inbox_all__") ?? []).slice(0, 10).map((r) => r.threadId),
      );
      for (const tab of resolved) {
        const expected = byTab.get(tab.id) ?? [];
        expect(allPage.counts.get(tab.id)).toEqual({
          total: expected.length,
          unread: expected.filter((item) => item.unreadCount > 0).length,
        });
      }

      // Past-end offset still preserves exact counts across all tabs.
      const pastEnd = await store.readInboxTabWindows({
        ownerEmail: OWNER,
        accountEmails: ACCOUNTS,
        tabs: resolved,
        pageTabId: "__inbox_all__",
        pageOffset: 500,
        pageLimit: 10,
        previewLimit: 0,
      });
      expect(pastEnd.page).toEqual([]);
      expect(pastEnd.counts.get("__inbox_all__")?.total).toBe(
        (byTab.get("__inbox_all__") ?? []).length,
      );
    } finally {
      exec.execute = originalExecute as typeof exec.execute;
    }
  }, 60_000);
});
