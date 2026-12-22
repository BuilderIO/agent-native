import { describe, expect, it } from "vitest";

import { tasksAppSelection } from "./task-app-selection";

describe("tasksAppSelection", () => {
  it("publishes nothing when no task is selected", () => {
    expect(tasksAppSelection([])).toBeNull();
  });

  it("reports one task without count metadata", () => {
    expect(
      tasksAppSelection([{ id: "t1", title: "Ship  it\n", done: false }]),
    ).toEqual({
      id: "t1",
      documentId: "tasks",
      title: "Ship it",
      kind: "task",
      metadata: { done: false },
    });
  });

  it("bounds the title and the id list for a large selection", () => {
    const tasks = Array.from({ length: 9 }, (_, i) => ({
      id: `t${i}`,
      title: i === 0 ? "x".repeat(200) : `task ${i}`,
      done: false,
    }));
    const selection = tasksAppSelection(tasks);
    expect(selection?.title).toHaveLength(60);
    expect(selection?.title.endsWith("... +8")).toBe(true);
    expect(selection?.metadata).toMatchObject({
      selectedCount: 9,
      taskIds: "t0,t1,t2,t3,t4",
    });
  });

  it("never publishes an empty title", () => {
    expect(
      tasksAppSelection([{ id: "t1", title: "  ", done: true }])?.title,
    ).toBe("Untitled task");
  });
});
