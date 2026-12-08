import type {
  AgentActivity,
  AgentEvent,
  AgentMessage,
  AgentRunSnapshot,
  AgentThreadSnapshot,
  AgentToolCall,
} from "@agent-native/agentkit/protocol";

export type ConversationScenario =
  | "complete"
  | "structured"
  | "working"
  | "empty"
  | "failed"
  | "question"
  | "approval";

export const conversationThreadId = "launch-readiness";
export const conversationTitle = "Launch readiness";

const timestamp = (minutes: number, seconds = 0) =>
  new Date(Date.UTC(2026, 10, 17, 16, minutes, seconds)).toISOString();

function message(
  id: string,
  role: "user" | "assistant",
  minute: number,
  text: string,
): AgentMessage {
  return {
    id,
    role,
    createdAt: timestamp(minute),
    status: "complete",
    parts: [{ type: "text", format: "markdown", text }],
  };
}

function runEvent(runId: string, sequence: number, minute: number) {
  return {
    id: `${runId}-event-${sequence}`,
    threadId: conversationThreadId,
    runId,
    sequence,
    occurredAt: timestamp(minute, sequence),
  };
}

function run(
  id: string,
  minute: number,
  status: AgentRunSnapshot["status"],
  lastSequence: number,
  additions?: Partial<AgentRunSnapshot>,
): AgentRunSnapshot {
  return {
    id,
    threadId: conversationThreadId,
    status,
    lastSequence,
    startedAt: timestamp(minute),
    ...additions,
  };
}

const firstRequest = message(
  "launch-request",
  "user",
  0,
  "Can you pull together the launch risks from the QA notes and the support handoff? We’re aiming for Thursday.",
);
firstRequest.parts.push({
  type: "file",
  name: "QA notes.pdf",
  mediaType: "application/pdf",
  fileId: "launch-qa-notes",
});
const firstReply = message(
  "launch-summary",
  "assistant",
  2,
  "Thursday still looks achievable. **One issue needs a decision before we can ship.**\n\n## Launch risks\n\n- **Checkout retry.** A declined payment can leave Safari on a blank screen. QA has a fix in review and will rerun the regression before noon.\n- **Support handoff.** The refund escalation path has an owner. Add that contact to the runbook before the handoff.",
);
const secondRequest = message(
  "checklist-request",
  "user",
  4,
  "Turn that into a checklist I can hand to the launch lead.",
);
const secondReply = message(
  "launch-checklist",
  "assistant",
  5,
  "### Thursday go/no-go\n\n1. **11:00** · QA reruns checkout on Safari with a declined card.\n2. **12:00** · Support adds the refund escalation contact to the launch runbook.\n3. **13:00** · The launch lead makes the go/no-go call. Hold the rollout if checkout still returns a blank screen.",
);

export const exampleDeploymentId =
  "deploy_" + "0123456789abcdef".repeat(25).slice(0, 393);
const deploymentRecord = {
  id: exampleDeploymentId,
  target: { environment: { name: "production", region: "us-west" } },
  reportUrl: `https://example.com/releases/${exampleDeploymentId}/checkout-report`,
  checks: Array.from({ length: 30 }, (_, index) => `check-${index + 1}`),
};
const structuredReply = message(
  "launch-record",
  "assistant",
  5,
  [
    "Here’s the deployment record.",
    "",
    "```json",
    JSON.stringify(deploymentRecord, null, 2),
    "```",
    "",
    "| Field | Meaning |",
    "| --- | --- |",
    "| id | Stable identifier for this deployment. |",
    "| `target.environment.region` | Region where the release runs. |",
    "| reportUrl | Link to the checkout report. |",
    "| checks | The 30 checks included in the release gate. |",
  ].join("\n"),
);
const structuredRequest = message(
  "launch-record-request",
  "user",
  4,
  "Write the full deployment record as JSON and explain its fields in a table.",
);

const readNotes: AgentToolCall = {
  id: "read-qa-notes",
  runId: "launch-research",
  name: "read",
  status: "completed",
  input: { path: "launch/QA notes.pdf" },
  output: { result: "One unresolved checkout retry in Safari" },
};

const readHandoff: AgentToolCall = {
  id: "read-support-handoff",
  runId: "launch-research",
  name: "read",
  status: "completed",
  input: { path: "launch/Support handoff.md" },
  output: { result: "An owner is assigned" },
};

export const searchCheckoutQuery =
  "Safari checkout leaves a blank screen after a declined payment and retry";

const searchCheckout: AgentToolCall = {
  id: "search-checkout-regression",
  runId: "launch-research",
  name: "web-search",
  status: "completed",
  input: { query: searchCheckoutQuery },
  output: {
    results: [
      {
        title: "Checkout retry notes",
        url: "https://example.com/qa/checkout-retry",
      },
    ],
  },
};

const firstTurnEvents: AgentEvent[] = [
  { ...runEvent("launch-research", 1, 0), type: "run.started" },
  {
    ...runEvent("launch-research", 2, 0),
    type: "message.created",
    message: firstRequest,
  },
  {
    ...runEvent("launch-research", 3, 0),
    type: "tool.started",
    toolCall: readNotes,
  },
  {
    ...runEvent("launch-research", 4, 1),
    type: "tool.updated",
    toolCall: readNotes,
  },
  {
    ...runEvent("launch-research", 5, 1),
    type: "tool.started",
    toolCall: readHandoff,
  },
  {
    ...runEvent("launch-research", 6, 1),
    type: "tool.updated",
    toolCall: readHandoff,
  },
  {
    ...runEvent("launch-research", 7, 1),
    type: "tool.started",
    toolCall: searchCheckout,
  },
  {
    ...runEvent("launch-research", 8, 1),
    type: "tool.updated",
    toolCall: searchCheckout,
  },
  {
    ...runEvent("launch-research", 9, 2),
    type: "message.completed",
    message: firstReply,
  },
  { ...runEvent("launch-research", 10, 2), type: "run.completed" },
];

const activeWork: AgentActivity = {
  id: "verify-checkout",
  runId: "launch-checklist",
  kind: "check",
  label: "Checking the latest checkout results",
  detail: "Safari · checkout retry",
  status: "running",
  startedAt: timestamp(4, 3),
};

export function conversationSnapshot(
  scenario: ConversationScenario,
): AgentThreadSnapshot {
  const snapshot: AgentThreadSnapshot = {
    id: conversationThreadId,
    title: conversationTitle,
    createdAt: timestamp(0),
    updatedAt: timestamp(5),
    messages: [],
    runs: [],
    events: [],
  };
  if (scenario === "empty") return snapshot;

  const request = scenario === "structured" ? structuredRequest : secondRequest;
  snapshot.messages = [firstRequest, firstReply, request];
  snapshot.events = [
    ...firstTurnEvents,
    { ...runEvent("launch-checklist", 1, 4), type: "run.started" },
    {
      ...runEvent("launch-checklist", 2, 4),
      type: "message.created",
      message: request,
    },
  ];
  snapshot.runs = [
    run("launch-research", 0, "completed", 10, {
      completedAt: timestamp(2, 10),
    }),
  ];
  snapshot.toolCalls = [readNotes, readHandoff, searchCheckout];

  if (scenario === "complete" || scenario === "structured") {
    const reply = scenario === "structured" ? structuredReply : secondReply;
    snapshot.messages.push(reply);
    snapshot.events.push(
      {
        ...runEvent("launch-checklist", 3, 5),
        type: "message.completed",
        message: reply,
      },
      { ...runEvent("launch-checklist", 4, 5), type: "run.completed" },
    );
    snapshot.runs.push(
      run("launch-checklist", 4, "completed", 4, {
        completedAt: timestamp(5, 4),
      }),
    );
    return snapshot;
  }

  if (scenario === "failed") {
    const error = {
      code: "run_timeout",
      message:
        "The run reached its time limit before completion was confirmed.",
      retryable: true,
    };
    const unfinishedChecklist: AgentToolCall = {
      id: "write-launch-checklist",
      runId: "launch-checklist",
      name: "write",
      status: "failed",
      input: { path: "launch/Release checklist.md" },
      metadata: { notExecuted: true },
    };
    snapshot.toolCalls.push(unfinishedChecklist);
    snapshot.events.push(
      {
        ...runEvent("launch-checklist", 3, 5),
        type: "tool.updated",
        toolCall: unfinishedChecklist,
      },
      { ...runEvent("launch-checklist", 4, 5), type: "run.failed", error },
      { ...runEvent("launch-retry", 1, 6), type: "run.started" },
      { ...runEvent("launch-retry", 2, 7), type: "run.failed", error },
    );
    snapshot.runs.push(
      run("launch-checklist", 4, "failed", 4, {
        completedAt: timestamp(5, 4),
        error,
      }),
      run("launch-retry", 6, "failed", 2, {
        completedAt: timestamp(7, 2),
        error,
      }),
    );
    return snapshot;
  }

  const working = scenario === "working";
  snapshot.activeRunIds = ["launch-checklist"];
  snapshot.runs.push(
    run(
      "launch-checklist",
      4,
      working ? "running" : "awaiting_approval",
      working ? 3 : 2,
    ),
  );
  if (working) {
    snapshot.activities = [activeWork];
    snapshot.events.push({
      ...runEvent("launch-checklist", 3, 4),
      type: "activity.started",
      activity: activeWork,
    });
  } else {
    snapshot.approvals = [
      {
        runId: "launch-checklist",
        status: "pending",
        request:
          scenario === "question"
            ? {
                id: "checklist-audience",
                kind: "choice",
                title: "Who should receive the launch checklist?",
                options: [
                  {
                    id: "launch-lead",
                    label: "Launch lead",
                    description: "Send the go/no-go checklist privately.",
                  },
                  {
                    id: "launch-team",
                    label: "Launch team",
                    description: "Include QA and Support in the handoff.",
                  },
                ],
              }
            : {
                id: "share-checklist",
                kind: "approval",
                title: "Share the checklist with the launch team?",
                description:
                  "This posts the checkout gate and support handoff to the launch channel.",
              },
      },
    ];
  }
  return snapshot;
}

export const launchPrompts = [
  "Summarize the launch risks",
  "Draft the launch checklist",
  "Write a support handoff",
];

export function appendPreviewPrompts(
  snapshot: AgentThreadSnapshot,
  prompts: readonly string[],
): AgentThreadSnapshot {
  if (!prompts.length) return snapshot;
  const replies: Record<string, string> = {
    "Summarize the launch risks":
      "The open risk is the Safari checkout retry. The support handoff has an owner, and the runbook needs their contact.",
    "Draft the launch checklist":
      "1. Rerun checkout on Safari.\n2. Complete the Support section of the runbook.\n3. Make the go/no-go call at 13:00.",
    "Write a support handoff":
      "The checkout retry is still being checked. For refunds, use the launch runbook to reach the designated escalation owner.",
  };
  return {
    ...snapshot,
    suggestions: [],
    messages: [
      ...snapshot.messages,
      ...prompts.flatMap((prompt, index) => [
        message(`preview-prompt-${index}`, "user", 8 + index, prompt),
        message(
          `preview-reply-${index}`,
          "assistant",
          8 + index,
          replies[prompt] ??
            "The launch stays on track if the Safari checkout rerun passes. QA will confirm the result and Support will update the escalation contact in the runbook.",
        ),
      ]),
    ],
  };
}
