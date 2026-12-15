// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";

const useActionMutation = vi.hoisted(() => vi.fn());
const useActionQuery = vi.hoisted(() => vi.fn());
const useQueryClient = vi.hoisted(() => vi.fn());

vi.mock("@agent-native/core/client/hooks", () => ({
  useActionMutation,
  useActionQuery,
}));
vi.mock("@tanstack/react-query", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-query")>()),
  useQueryClient,
}));

import {
  type Comment,
  unconfirmedCommentsStorageKey,
  useComments,
  useCreateComment,
} from "./use-comments";

const storageKey = unconfirmedCommentsStorageKey("doc-1");
const alice = { email: "alice@example.com", name: "Alice" };

function comment(overrides: Partial<Comment> = {}): Comment {
  return {
    id: "root-1",
    document_id: "doc-1",
    thread_id: "root-1",
    parent_id: null,
    content: "Original",
    quoted_text: "Quote",
    anchor_prefix: null,
    anchor_suffix: null,
    anchor_start_offset: 3,
    mentions: [],
    author_email: "alice@example.com",
    author_name: "Alice",
    resolved: 0,
    created_at: "2026-09-04T12:00:00.000Z",
    updated_at: "2026-09-04T12:00:00.000Z",
    notion_comment_id: null,
    submission_source: "frontend",
    submission_run_id: null,
    ...overrides,
  };
}

type Variables = Record<string, unknown>;

interface CommentsQueryOptions {
  select: (data: unknown) => Array<{ comments: Comment[] }>;
}

interface CreateCommentOptions {
  onMutate: (variables: Variables) => Promise<{ operationId: string }>;
  onSuccess: (
    result: { id: string; threadId: string },
    variables: Variables,
    context: unknown,
  ) => void;
  onError: (error: Error, variables: Variables, context: unknown) => void;
  reconcileAmbiguous: (
    documentId: string,
    operationId: string,
  ) => Promise<"confirmed" | "unresolved">;
}

function queryClient(initial = [comment()]) {
  let data: { comments: Comment[] } = { comments: initial };
  const client = {
    cancelQueries: vi.fn(async () => undefined),
    getQueryData: vi.fn(() => data),
    setQueryData: vi.fn(
      (
        _queryKey: unknown,
        update: (current: { comments: Comment[] }) => { comments: Comment[] },
      ) => {
        data = update(data);
        return data;
      },
    ),
    invalidateQueries: vi.fn(async () => undefined),
    refetchQueries: vi.fn(async () => undefined),
    getQueryCache: () => ({ findAll: () => [], get: () => undefined }),
    read: () => data,
    replace: (comments: Comment[]) => {
      data = { comments };
    },
  };
  useQueryClient.mockReturnValue(client);
  return client;
}

function shown(
  client: ReturnType<typeof queryClient>,
  email?: string | null,
): Comment[] {
  // eslint-disable-next-line react-hooks/rules-of-hooks -- Hook dependencies are mocked to expose query options without mounting React.
  const commentsQuery = useComments(
    "doc-1",
    email,
  ) as unknown as CommentsQueryOptions;
  return commentsQuery
    .select(client.read())
    .flatMap((thread) => thread.comments);
}

function create() {
  // eslint-disable-next-line react-hooks/rules-of-hooks -- Hook dependencies are mocked to expose mutation options without mounting React.
  return useCreateComment(alice) as unknown as CreateCommentOptions;
}

const timeout = () =>
  Object.assign(new Error("Timed out"), { timedOut: true as const });

async function unconfirmedThenReload(
  variables: Variables = {
    documentId: "doc-1",
    content: "Keep me",
    quotedText: "Quote",
    anchorStartOffset: 3,
  },
) {
  queryClient();
  const mutation = create();
  const context = await mutation.onMutate(variables);
  mutation.onError(timeout(), variables, context);
  return { operationId: context.operationId, client: queryClient() };
}

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
  useActionMutation.mockImplementation((_name, options) => options);
  useActionQuery.mockImplementation((_name, _variables, options) => options);
});

describe("a new comment whose save went unanswered", () => {
  it("comes back after a reload, waiting on its check, and goes once the check finds it saved", async () => {
    const { operationId, client } = await unconfirmedThenReload();

    const kept = shown(client, "Alice@Example.com").filter(
      ({ content }) => content === "Keep me",
    );
    expect(kept).toHaveLength(1);
    expect(kept[0]).toMatchObject({
      id: `optimistic-${operationId}`,
      quoted_text: "Quote",
      anchor_start_offset: 3,
      mutation: { operationId, status: "error", ambiguous: true },
    });

    client.refetchQueries.mockImplementationOnce(async () => {
      client.replace([
        comment(),
        comment({
          id: operationId,
          thread_id: operationId,
          content: "Keep me",
        }),
      ]);
    });
    await expect(
      create().reconcileAmbiguous("doc-1", operationId),
    ).resolves.toBe("confirmed");
    expect(window.localStorage.getItem(storageKey)).toBeNull();
    const saved = shown(client, alice.email).filter(
      ({ content }) => content === "Keep me",
    );
    expect(saved).toHaveLength(1);
    expect(saved[0]?.mutation).toBeUndefined();
  });

  it("stays through another reload while the check can't find it, and goes once its retry saves", async () => {
    const variables = {
      documentId: "doc-1",
      content: "On the Property",
      propertyId: "status",
      databaseId: "tasks",
    };
    const { operationId, client } = await unconfirmedThenReload(variables);
    const recovered = shown(client, alice.email);
    expect(recovered[recovered.length - 1]).toMatchObject({
      property_id: "status",
      property_database_id: "tasks",
      mutation: { operationId, ambiguous: true },
    });

    client.refetchQueries.mockImplementationOnce(async () => {
      client.replace([comment()]);
    });
    await expect(
      create().reconcileAmbiguous("doc-1", operationId),
    ).resolves.toBe("unresolved");
    expect(window.localStorage.getItem(storageKey)).toContain(operationId);

    const reloaded = queryClient();
    expect(
      shown(reloaded, alice.email).some(
        ({ mutation }) => mutation?.operationId === operationId,
      ),
    ).toBe(true);

    const retry = create();
    const retryVariables = { ...variables, clientOperationId: operationId };
    const context = await retry.onMutate(retryVariables);
    retry.onSuccess(
      { id: operationId, threadId: operationId },
      retryVariables,
      context,
    );
    expect(window.localStorage.getItem(storageKey)).toBeNull();
  });

  it("comes back only for the person who sent it", async () => {
    const { client } = await unconfirmedThenReload();
    expect(
      shown(client, "bob@example.com").map(({ content }) => content),
    ).toEqual(["Original"]);
    expect(shown(queryClient()).map(({ content }) => content)).toEqual([
      "Original",
    ]);
  });

  it("isn't kept when it's a reply, whose draft keeps it, or when the save was refused", async () => {
    queryClient();
    const mutation = create();
    const reply = {
      documentId: "doc-1",
      content: "A reply",
      threadId: "root-1",
      parentId: "root-1",
    };
    mutation.onError(timeout(), reply, await mutation.onMutate(reply));
    const refused = { documentId: "doc-1", content: "Refused" };
    mutation.onError(
      Object.assign(new Error("Forbidden"), { status: 403 }),
      refused,
      await mutation.onMutate(refused),
    );
    expect(window.localStorage.getItem(storageKey)).toBeNull();
  });

  it("is let go when its retry is refused outright", async () => {
    const { operationId } = await unconfirmedThenReload({
      documentId: "doc-1",
      content: "Page comment",
    });
    const retry = create();
    const variables = {
      documentId: "doc-1",
      content: "Page comment",
      clientOperationId: operationId,
    };
    retry.onError(
      Object.assign(new Error("Forbidden"), { status: 403 }),
      variables,
      await retry.onMutate(variables),
    );
    expect(window.localStorage.getItem(storageKey)).toBeNull();
  });

  it("brings nothing back from storage it can't read", () => {
    window.localStorage.setItem(storageKey, "{not json");
    expect(
      shown(queryClient(), alice.email).map(({ content }) => content),
    ).toEqual(["Original"]);
    window.localStorage.setItem(
      storageKey,
      JSON.stringify({
        version: 1,
        comments: [
          {
            operationId: "op-1",
            email: alice.email,
            comment: comment({ id: "optimistic-op-1", document_id: "doc-2" }),
          },
        ],
      }),
    );
    expect(
      shown(queryClient(), alice.email).map(({ content }) => content),
    ).toEqual(["Original"]);
  });
});
