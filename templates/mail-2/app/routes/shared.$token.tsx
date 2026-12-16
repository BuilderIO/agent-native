import { appPath } from "@agent-native/core/client/api-path";
import { useFormatters, useT } from "@agent-native/core/client/i18n";
import { SSR_MAX_AGE_HEADER } from "@agent-native/core/shared";
import { useEffect, useState, type FormEvent } from "react";
import { useLoaderData, useParams } from "react-router";
import type { HeadersArgs, LoaderFunctionArgs } from "react-router";

import type { SharedConversationComment } from "../../shared/shared-conversation";
import { Button } from "../components/ui/button";
import { Skeleton } from "../components/ui/skeleton";
import { Textarea } from "../components/ui/textarea";
import {
  postSharedConversationComment,
  useSharedConversation,
} from "../lib/shared-conversation-client";

export function meta() {
  return [
    { title: "Shared conversation" },
    { name: "robots", content: "noindex, nofollow" },
  ];
}

export function headers({ errorHeaders, loaderHeaders }: HeadersArgs) {
  const answer = new Headers(errorHeaders ?? loaderHeaders);
  answer.set(SSR_MAX_AGE_HEADER, "0");
  return answer;
}

export async function loader({ params }: LoaderFunctionArgs) {
  const { loadSharedConversationPage } =
    await import("../../server/lib/shared-conversation-page.js");
  return loadSharedConversationPage(params.token ?? "");
}

// Public, read-only view of a link-shared conversation. The snapshot is plain
// text, rendered as text nodes, so nothing a sender wrote can run here.
export default function SharedConversationRoute() {
  const t = useT();
  const { formatDate, formatList } = useFormatters();
  const { token = "" } = useParams();
  const preloaded = useLoaderData<typeof loader>();
  const query = useSharedConversation(token, preloaded);
  const result = query.data;

  let content: React.ReactNode;
  if (query.isPending) {
    content = (
      <div aria-hidden="true" className="space-y-4">
        <Skeleton className="h-7 w-2/3" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  } else if (query.isError || !result) {
    content = <p role="alert">{t("mail.workspace.sharing.loadFailed")}</p>;
  } else if (result.status === "revoked") {
    content = <p role="alert">{t("mail.workspace.sharing.revokedMessage")}</p>;
  } else if (result.status === "not-found") {
    content = (
      <div role="alert">
        <h1 className="text-lg font-semibold">
          {t("mail.workspace.sharing.notFoundTitle")}
        </h1>
        <p>{t("mail.workspace.sharing.notFoundMessage")}</p>
      </div>
    );
  } else {
    const { snapshot } = result;
    content = (
      <article>
        <h1 className="text-xl font-semibold">{snapshot.subject}</h1>
        {snapshot.participants.length > 0 ? (
          <p className="mt-2 text-sm opacity-70" data-shared-participants>
            {t("mail.workspace.sharing.participants")}:{" "}
            {formatList(snapshot.participants)}
          </p>
        ) : null}
        {snapshot.omittedEarlier > 0 ? (
          <p className="mt-2 text-sm opacity-70">
            {t("mail.workspace.sharing.earlierOmitted", {
              count: snapshot.omittedEarlier,
            })}
          </p>
        ) : null}
        <ol className="mt-6 space-y-6">
          {snapshot.messages.map((message, index) => (
            <li
              key={index}
              className="rounded-lg border p-4"
              data-shared-message
            >
              <header className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                <span className="font-medium">
                  {message.from}
                  {message.draft
                    ? ` (${t("mail.workspace.sharing.draftLabel")})`
                    : ""}
                </span>
                {message.draft && message.to ? (
                  <span className="opacity-70">
                    {t("mail.compose.to")}: {message.to}
                  </span>
                ) : null}
                {message.date &&
                !Number.isNaN(new Date(message.date).getTime()) ? (
                  <time className="opacity-70" dateTime={message.date}>
                    {formatDate(message.date, {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </time>
                ) : null}
              </header>
              <div className="mt-3 whitespace-pre-wrap break-words text-sm">
                {message.body.trim()
                  ? message.body
                  : message.draft
                    ? t("mail.workspace.sharing.emptyDraft")
                    : ""}
              </div>
              {message.attachments?.length ? (
                <ul className="mt-3 flex flex-wrap gap-2">
                  {message.attachments.map((name, index) => {
                    const attachmentRef = message.attachmentRefs?.[index];
                    return (
                      <li
                        className="max-w-full break-all rounded-md border px-3 py-2 text-sm"
                        key={`${index}-${name}`}
                      >
                        {attachmentRef?.partId ? (
                          <a
                            className="text-primary underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                            download={name}
                            href={appPath(
                              `/api/shared-mail/${encodeURIComponent(token)}/attachment?messageId=${encodeURIComponent(attachmentRef.messageId)}&partId=${encodeURIComponent(attachmentRef.partId)}`,
                            )}
                          >
                            {name}
                          </a>
                        ) : (
                          name
                        )}
                      </li>
                    );
                  })}
                </ul>
              ) : null}
              {message.truncated ? (
                <p className="mt-2 text-xs opacity-70">
                  {t("mail.workspace.sharing.cutShort")}
                </p>
              ) : null}
            </li>
          ))}
        </ol>
        {result.kind === "thread" ? (
          <SharedConversationComments
            token={token}
            comments={result.comments}
          />
        ) : null}
      </article>
    );
  }

  return <main className="mx-auto w-full max-w-3xl px-4 py-10">{content}</main>;
}

function SharedConversationComments({
  token,
  comments,
}: {
  token: string;
  comments: SharedConversationComment[];
}) {
  const t = useT();
  const { formatDate } = useFormatters();
  const [visibleComments, setVisibleComments] = useState(comments);
  const [body, setBody] = useState("");
  const [isPosting, setIsPosting] = useState(false);
  const [hasPosted, setHasPosted] = useState(false);
  const [hasError, setHasError] = useState(false);

  useEffect(() => setVisibleComments(comments), [comments]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isPosting || !body.trim()) return;
    setIsPosting(true);
    setHasPosted(false);
    setHasError(false);
    try {
      const comment = await postSharedConversationComment(token, body);
      setVisibleComments((current) => [...current, comment]);
      setBody("");
      setHasPosted(true);
    } catch {
      setHasError(true);
    } finally {
      setIsPosting(false);
    }
  };

  return (
    <section className="mt-8 border-t pt-6">
      <h2 className="text-lg font-semibold">
        {t("mail.workspace.sharing.comments")}
      </h2>
      {visibleComments.length > 0 ? (
        <ol className="mt-4 space-y-4">
          {visibleComments.map((comment) => (
            <li key={comment.id} className="rounded-lg border p-4">
              <header className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                <span className="font-medium">
                  {comment.isPublic && comment.authorEmail === "Guest"
                    ? t("mail.workspace.sharing.commentGuest")
                    : comment.authorEmail}
                </span>
                <time
                  className="opacity-70"
                  dateTime={new Date(comment.createdAt).toISOString()}
                >
                  {formatDate(comment.createdAt, {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                </time>
              </header>
              <p className="mt-2 whitespace-pre-wrap break-words text-sm">
                {comment.body}
              </p>
            </li>
          ))}
        </ol>
      ) : null}
      <form
        className="mt-4 space-y-3"
        onSubmit={(event) => {
          void submit(event);
        }}
      >
        <label className="sr-only" htmlFor="shared-comment-body">
          {t("mail.workspace.sharing.commentLabel")}
        </label>
        <Textarea
          id="shared-comment-body"
          maxLength={4000}
          onChange={(event) => setBody(event.currentTarget.value)}
          placeholder={t("mail.workspace.sharing.commentPlaceholder")}
          rows={3}
          value={body}
        />
        <div className="flex justify-end">
          <Button disabled={isPosting || !body.trim()} type="submit">
            {isPosting
              ? t("mail.workspace.sharing.commentPosting")
              : t("mail.workspace.sharing.postComment")}
          </Button>
        </div>
        {hasError ? (
          <p role="alert">{t("mail.workspace.sharing.commentFailed")}</p>
        ) : null}
        {hasPosted ? (
          <p role="status">{t("mail.workspace.sharing.commentPosted")}</p>
        ) : null}
      </form>
    </section>
  );
}
