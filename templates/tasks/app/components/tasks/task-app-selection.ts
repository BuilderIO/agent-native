import type { AppSelection } from "@agent-native/core/client/host";

const MAX_TITLE_LENGTH = 60;
const MAX_LISTED_IDS = 5;

interface SelectedTask {
  id: string;
  title: string;
  done: boolean;
}

/**
 * The tasks ticked in the visible task list. The first picked task is the
 * primary item; the rest ride along as a count and a short, capped id list.
 */
export function tasksAppSelection(
  selectedTasks: readonly SelectedTask[],
): AppSelection | null {
  const primary = selectedTasks.values().next().value;
  if (!primary) return null;
  const title = primary.title.replace(/\s+/g, " ").trim() || "Untitled task";
  const suffix =
    selectedTasks.length > 1 ? ` +${selectedTasks.length - 1}` : "";
  const limit = MAX_TITLE_LENGTH - suffix.length;
  return {
    id: primary.id,
    documentId: "tasks",
    title:
      (title.length > limit ? `${title.slice(0, limit - 3)}...` : title) +
      suffix,
    kind: "task",
    metadata: {
      done: primary.done,
      ...(selectedTasks.length > 1
        ? {
            selectedCount: selectedTasks.length,
            taskIds: selectedTasks
              .slice(0, MAX_LISTED_IDS)
              .map((task) => task.id)
              .join(","),
          }
        : {}),
    },
  };
}
