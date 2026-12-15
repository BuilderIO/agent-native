import { useAppSelection } from "@agent-native/core/client/host";
import { useT } from "@agent-native/core/client/i18n";
import { reportWriteFailure } from "@agent-native/core/client/write-failure";
import { focusAgentChat } from "@agent-native/toolkit/app/chat";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { INERT_SORTABLE_PROPS } from "@/components/dnd/SortableItem";
import { AddListItemInput } from "@/components/shared/AddListItemInput";
import { BulkDeleteDialog } from "@/components/shared/BulkDeleteDialog";
import { DeleteItemDialog } from "@/components/shared/DeleteItemDialog";
import { ListRowPreview } from "@/components/shared/dnd/ListRowPreview";
import { List } from "@/components/shared/list/List";
import { ListSkeletonRows } from "@/components/shared/list/ListSkeletonRows";
import { ListEmptyState } from "@/components/shared/ListEmptyState";
import { ListViewHeader } from "@/components/shared/ListViewHeader";
import { ListSelectionBar } from "@/components/shared/selection/ListSelectionBar";
import { useListSelection } from "@/components/shared/selection/use-list-selection";
import { TaskFieldsSidebar } from "@/components/tasks/fields/TaskFieldsSidebar";
import { tasksAppSelection } from "@/components/tasks/task-app-selection";
import { TaskListHeaderRow } from "@/components/tasks/TaskListHeaderRow";
import { TaskListRow } from "@/components/tasks/TaskListRow";
import { useTaskSave } from "@/hooks/use-task-save";
import {
  useBulkDeleteTasks,
  useBulkUpdateTasks,
  useCreateTask,
  useDeleteTask,
  useReorderTasks,
  type TaskWithFields,
} from "@/hooks/use-tasks";

interface TaskListProps {
  serverTasks: TaskWithFields[];
  hasCompletedTasks?: boolean;
  isPending: boolean;
  includeDone: boolean;
  onIncludeDoneChange: (next: boolean) => void;
  activeTaskId: string | null;
  setActiveTaskId: (taskId: string | null) => void;
}

function NoTasksMessage({
  hasHiddenCompletedTasks,
}: {
  hasHiddenCompletedTasks: boolean;
}) {
  const t = useT();
  if (hasHiddenCompletedTasks) {
    return (
      <ListEmptyState
        heading={t("tasks.allCompleteHeading")}
        description={t("tasks.allCompleteDescription")}
      />
    );
  }

  return (
    <ListEmptyState
      heading={t("tasks.emptyHeading")}
      description={t("tasks.emptyDescription")}
    />
  );
}

export function TaskList({
  serverTasks,
  hasCompletedTasks = false,
  isPending,
  includeDone,
  onIncludeDoneChange,
  activeTaskId,
  setActiveTaskId,
}: TaskListProps) {
  const t = useT();
  const createTask = useCreateTask();
  const taskSave = useTaskSave();
  const titleEditStartRef = useRef(new Map<string, TaskWithFields>());
  const deleteTask = useDeleteTask();
  const reorderTasks = useReorderTasks();
  const bulkDeleteTasks = useBulkDeleteTasks();
  const bulkUpdateTasks = useBulkUpdateTasks();
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [allTasks, setAllTasks] = useState<TaskWithFields[]>(serverTasks);
  const [orderedTasks, setOrderedTasks] =
    useState<TaskWithFields[]>(serverTasks);
  const exitingIdsRef = useRef<Set<string>>(new Set());
  const tasks = useMemo(
    () => (includeDone ? allTasks : allTasks.filter((task) => !task.done)),
    [allTasks, includeDone],
  );
  const hasTasks = allTasks.length > 0;
  const hasHiddenCompletedTasks =
    !includeDone && tasks.length === 0 && (hasTasks || hasCompletedTasks);
  const selection = useListSelection(tasks, "tasksSelection");
  const selectionActive = selection.state.selectionMode;
  const appSelection = useMemo(
    () => tasksAppSelection(selection.state.selectedItems),
    [selection.state.selectedItems],
  );
  useAppSelection(appSelection);
  const toolbarBusy = bulkUpdateTasks.isPending || taskSave.isPending;
  const panelTask = activeTaskId
    ? (allTasks.find((task) => task.id === activeTaskId) ?? null)
    : null;

  const pendingDeleteTask = pendingDeleteId
    ? tasks.find((task) => task.id === pendingDeleteId)
    : null;

  useEffect(() => {
    setAllTasks(serverTasks);
  }, [serverTasks]);

  useEffect(() => {
    setOrderedTasks((prev) => {
      const exitingIds = exitingIdsRef.current;

      if (includeDone) {
        exitingIds.clear();
      } else {
        for (const id of [...exitingIds]) {
          const serverTask = tasks.find((task) => task.id === id);
          if (serverTask && !serverTask.done) {
            exitingIds.delete(id);
          }
        }
      }

      if (exitingIds.size === 0) {
        return tasks;
      }

      const nextTasks = [...tasks];
      for (const [previousIndex, task] of prev.entries()) {
        if (!exitingIds.has(task.id)) continue;
        const insertAt = Math.min(previousIndex, nextTasks.length);
        nextTasks.splice(insertAt, 0, { ...task, done: true });
      }

      return nextTasks;
    });
  }, [tasks, includeDone]);

  useEffect(() => {
    if (!activeTaskId || includeDone || isPending) return;
    if (tasks.some((task) => task.id === activeTaskId)) return;
    onIncludeDoneChange(true);
  }, [activeTaskId, includeDone, isPending, tasks, onIncludeDoneChange]);

  function handleReorder(nextTasks: TaskWithFields[]) {
    setOrderedTasks(nextTasks);
    reorderTasks.mutate(
      { taskIds: nextTasks.map((task) => task.id), includeDone },
      {
        onError: () => {
          setOrderedTasks(
            tasks.filter((task) => !exitingIdsRef.current.has(task.id)),
          );
        },
      },
    );
  }

  async function handleBulkDelete(ids: string[]) {
    await bulkDeleteTasks.mutateAsync({ taskIds: ids });
  }

  async function confirmBulkDelete() {
    const ids = selection.state.selectedItems.map((item) => item.id);
    if (ids.length === 0) return;

    try {
      await handleBulkDelete(ids);
      toast.success(
        t("dialogs.deletedCount", {
          count: ids.length,
          entity:
            ids.length === 1
              ? t("tasks.entitySingular")
              : t("tasks.entityPlural"),
        }),
      );
      selection.actions.clearSelection();
      setBulkDeleteOpen(false);
    } catch (error) {
      reportWriteFailure(error, { label: t("tasks.bulkDeleteError") });
    }
  }

  return (
    <div className="flex min-h-0 flex-1 overflow-hidden">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <div className="flex min-h-0 flex-col gap-6 overflow-hidden">
          <ListViewHeader
            title={t("tasks.pageTitle")}
            isPending={isPending}
            showSelectToggle={hasTasks}
            selection={selection}
            toolbarBusy={toolbarBusy}
            includeDone={includeDone}
            onIncludeDoneChange={onIncludeDoneChange}
            showAgentToggle
          />

          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
            <div className="shrink-0">
              {selectionActive ? (
                <ListSelectionBar
                  promotedToTask
                  items={tasks.length === 0 ? [] : orderedTasks}
                  selection={selection}
                  toolbarBusy={toolbarBusy}
                  onOpenBulkDelete={() => setBulkDeleteOpen(true)}
                />
              ) : (
                <AddListItemInput
                  disabled={createTask.isPending}
                  onCreate={async (title) => {
                    await createTask.mutateAsync({ title });
                  }}
                />
              )}
            </div>

            <div className="shrink-0">
              <TaskListHeaderRow
                task={orderedTasks.find((task) => task.fields)}
              />
            </div>

            <div
              aria-label={
                isPending || tasks.length === 0
                  ? t("tasks.listAriaLabel")
                  : undefined
              }
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1 outline-none"
            >
              {isPending ? (
                <ListSkeletonRows />
              ) : tasks.length === 0 ? (
                <NoTasksMessage
                  hasHiddenCompletedTasks={hasHiddenCompletedTasks}
                />
              ) : (
                <List
                  items={orderedTasks}
                  selection={selection}
                  ariaLabel={t("tasks.listAriaLabel")}
                  onReorder={handleReorder}
                  renderItem={({ item, sortable }) => (
                    <TaskListRow
                      sortable={sortable}
                      selection={selection}
                      item={item}
                      fields={item.fields}
                      done={item.done}
                      highlighted={activeTaskId === item.id}
                      hideAfterComplete={!includeDone}
                      onStartTitleEdit={() =>
                        titleEditStartRef.current.set(item.id, item)
                      }
                      onUpdateTitle={(title) => {
                        const startedFrom = titleEditStartRef.current.get(
                          item.id,
                        );
                        titleEditStartRef.current.delete(item.id);
                        return taskSave.save(item, { title }, startedFrom);
                      }}
                      onUpdateDone={(done) => taskSave.save(item, { done })}
                      onOpenDetails={() => {
                        focusAgentChat();
                        setActiveTaskId(item.id);
                      }}
                      onRequestDelete={() => setPendingDeleteId(item.id)}
                      onBeginExit={() => {
                        exitingIdsRef.current.add(item.id);
                        setOrderedTasks((prev) =>
                          prev.map((row) =>
                            row.id === item.id ? { ...row, done: true } : row,
                          ),
                        );
                      }}
                      onExitAfterComplete={() => {
                        exitingIdsRef.current.delete(item.id);
                        setOrderedTasks((prev) =>
                          prev.filter((row) => row.id !== item.id),
                        );
                      }}
                    />
                  )}
                  renderOverlay={({ item, blockDragCount }) => (
                    <ListRowPreview
                      id={item.id}
                      overlayDataAttribute="data-dnd-overlay-task-id"
                      blockDragCount={blockDragCount}
                    >
                      <TaskListRow
                        sortable={INERT_SORTABLE_PROPS}
                        selection={selection}
                        item={item}
                        fields={item.fields}
                        done={item.done}
                        highlighted={false}
                        hideAfterComplete={false}
                        onUpdateTitle={async () => {}}
                        onUpdateDone={async () => {}}
                        onOpenDetails={() => {}}
                        onRequestDelete={() => {}}
                        onBeginExit={() => {}}
                        onExitAfterComplete={() => {}}
                      />
                    </ListRowPreview>
                  )}
                />
              )}
            </div>

            {!selectionActive ? (
              <DeleteItemDialog
                open={pendingDeleteTask !== null}
                onOpenChange={(open) => {
                  if (!open) setPendingDeleteId(null);
                }}
                entityLabel={t("tasks.entitySingular")}
                itemTitle={pendingDeleteTask?.title ?? null}
                pending={deleteTask.isPending}
                onConfirm={async () => {
                  if (!pendingDeleteId) return;
                  await deleteTask.mutateAsync({ taskId: pendingDeleteId });
                  setPendingDeleteId(null);
                }}
              />
            ) : null}

            <BulkDeleteDialog
              open={bulkDeleteOpen}
              onOpenChange={setBulkDeleteOpen}
              selectedItems={selection.state.selectedItems}
              entitySingular={t("tasks.entitySingular")}
              entityPlural={t("tasks.entityPlural")}
              pending={bulkDeleteTasks.isPending}
              onConfirm={() => void confirmBulkDelete()}
            />
          </div>
        </div>
      </div>

      <TaskFieldsSidebar
        task={panelTask}
        onSave={taskSave.save}
        onClose={() => setActiveTaskId(null)}
      />
      {taskSave.conflictPrompt}
    </div>
  );
}
