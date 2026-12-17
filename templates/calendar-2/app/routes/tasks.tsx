import { useLocale, useT } from "@agent-native/core/client/i18n";
import {
  CALENDAR_TASKS_RESOURCE,
  calendarTasksPage,
  type CalendarTask,
  type CalendarTaskWrite,
} from "@shared/calendar-tasks";
import { IconArrowLeft, IconChecklist } from "@tabler/icons-react";
import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router";

import { Button, Input, Textarea } from "@/components/house/forms";
import {
  actionErrorMessage,
  useActionMutation,
  useActionQuery,
  useSession,
} from "@/lib/calendar-action-hooks";
import { useCalendarDocumentTitle } from "@/lib/use-calendar-document-title";

export default function CalendarTasksRoute() {
  const t = useT();
  const location = useLocation();
  const session = useSession();
  const ownerEmail = session.session?.email;
  const create = calendarTasksPage(location.pathname) === "create";
  const title = t(create ? "calendarTasks.newTask" : "calendarTasks.title");
  const candidate: unknown = location.state?.calendarHref;
  const calendarHref =
    typeof candidate === "string" && /^\/(?![/\\])/.test(candidate)
      ? candidate
      : "/";
  useCalendarDocumentTitle({
    pathname: location.pathname,
    searchQuery: "",
    fallbackTitle: title,
    t,
  });

  return (
    <main
      className="h-dvh overflow-auto bg-background px-4 py-6 text-foreground sm:px-8 sm:py-10"
      data-calendar-tasks-page={create ? "create" : "list"}
    >
      <div className="mx-auto grid w-full max-w-2xl gap-6">
        <Link
          to={create ? "/tasks" : calendarHref}
          state={{ calendarHref }}
          className="flex w-fit items-center gap-2 rounded-md text-sm text-muted-foreground hover:text-foreground focus-visible:outline-2"
        >
          <IconArrowLeft
            size={16}
            className="rtl:rotate-180"
            aria-hidden="true"
          />
          {t(create ? "calendarTasks.title" : "calendarStudio.appName")}
        </Link>
        <h1 className="flex items-center gap-2 text-2xl font-semibold">
          <IconChecklist size={24} aria-hidden="true" />
          {title}
        </h1>
        {session.status === "authenticated" && ownerEmail ? (
          <CalendarTaskContent
            key={JSON.stringify([ownerEmail, create])}
            create={create}
            ownerEmail={ownerEmail}
            calendarHref={calendarHref}
          />
        ) : (
          <p role="status">{t("calendarTasks.loading")}</p>
        )}
      </div>
    </main>
  );
}

function CalendarTaskContent({
  create,
  ownerEmail,
  calendarHref,
}: {
  create: boolean;
  ownerEmail: string;
  calendarHref: string;
}) {
  const t = useT();
  const { locale } = useLocale();
  const navigate = useNavigate();
  const [title, setTitle] = useState("");
  const [details, setDetails] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [error, setError] = useState<string | null>(null);
  const list = useActionQuery<{ tasks: CalendarTask[] }>(
    "list-calendar-tasks",
    {},
    {
      enabled: !create,
      queryKeyScope: [ownerEmail],
      resources: [CALENDAR_TASKS_RESOURCE],
      foregroundRefetch: true,
    },
  );
  const write = useActionMutation<CalendarTask, CalendarTaskWrite>(
    "manage-calendar-task",
    { errorNotification: "caller", resources: [CALENDAR_TASKS_RESOURCE] },
  );

  function save(writeArgs: CalendarTaskWrite, onSuccess?: () => void) {
    if (write.isPending) return;
    setError(null);
    write.mutate(writeArgs, {
      ...(onSuccess ? { onSuccess } : {}),
      onError: (cause) =>
        setError(actionErrorMessage(cause) ?? t("calendarTasks.saveFailed")),
    });
  }

  function submitTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim()) return;
    save(
      {
        operation: "create",
        title: title.trim(),
        details: details.trim(),
        dueDate: dueDate || null,
      },
      () => void navigate("/tasks", { replace: true, state: { calendarHref } }),
    );
  }

  if (create) {
    return (
      <form className="grid max-w-lg gap-4" onSubmit={submitTask}>
        <label className="grid gap-2 text-sm font-medium">
          {t("calendarTasks.taskTitle")}
          <Input
            required
            maxLength={200}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
        </label>
        <label className="grid gap-2 text-sm font-medium">
          {t("calendarTasks.details")}
          <Textarea
            rows={3}
            maxLength={2000}
            value={details}
            onChange={(event) => setDetails(event.target.value)}
          />
        </label>
        <label className="grid max-w-52 gap-2 text-sm font-medium">
          {t("calendarTasks.dueDate")}
          <Input
            type="date"
            value={dueDate}
            onChange={(event) => setDueDate(event.target.value)}
          />
        </label>
        {error ? <p role="alert">{error}</p> : null}
        <Button
          className="w-fit"
          disabled={!title.trim() || write.isPending}
          type="submit"
        >
          {t(write.isPending ? "calendarTasks.saving" : "calendarTasks.save")}
        </Button>
      </form>
    );
  }

  const tasks = list.data?.tasks ?? [];
  const orderedTasks = [...tasks].sort(
    (left, right) => Number(left.completed) - Number(right.completed),
  );
  return (
    <>
      <Button
        className="w-fit"
        onClick={() => void navigate("/tasks/new", { state: { calendarHref } })}
      >
        {t("calendarTasks.newTask")}
      </Button>
      {error ? <p role="alert">{error}</p> : null}
      {list.isError ? (
        <div role="alert" className="flex flex-wrap items-center gap-3">
          <span>{t("calendarTasks.loadFailed")}</span>
          <Button variant="outline" onClick={() => void list.refetch()}>
            {t("calendarTasks.retry")}
          </Button>
        </div>
      ) : list.isPending ? (
        <p role="status">{t("calendarTasks.loading")}</p>
      ) : tasks.length === 0 ? (
        <p className="rounded-lg border border-dashed p-6 text-muted-foreground">
          {t("calendarTasks.empty")}
        </p>
      ) : (
        <ul className="divide-y rounded-lg border">
          {orderedTasks.map((task) => (
            <li key={task.id} className="flex items-start gap-3 px-4 py-3">
              <input
                aria-label={t("calendarTasks.completion", {
                  title: task.title,
                })}
                checked={task.completed}
                className="mt-1 size-4 shrink-0 accent-primary"
                disabled={write.isPending}
                onChange={() =>
                  save({
                    operation: "set-completed",
                    id: task.id,
                    completed: !task.completed,
                  })
                }
                type="checkbox"
              />
              <div className="min-w-0">
                <p
                  className={
                    task.completed ? "break-words line-through" : "break-words"
                  }
                >
                  {task.title}
                </p>
                {task.details ? (
                  <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">
                    {task.details}
                  </p>
                ) : null}
                {task.dueDate ? (
                  <time
                    dateTime={task.dueDate}
                    className="text-sm text-muted-foreground"
                  >
                    {new Intl.DateTimeFormat(locale, {
                      dateStyle: "medium",
                      timeZone: "UTC",
                    }).format(new Date(task.dueDate))}
                  </time>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
