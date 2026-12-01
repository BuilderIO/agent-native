import fs from "node:fs";

import {
  addCodeAgentCommandToAllowlist,
  appendCodeAgentTranscriptEvent,
  createCodeAgentRunRecord,
  updateCodeAgentRunRecord,
} from "./code-agent-runs.js";
import { appendMultiFrontierParticipantEvent } from "./multi-frontier-runs.js";

const [operation, runId, value] = process.argv.slice(2);
if (runId === undefined || value === undefined) {
  throw new Error("Usage: <operation> <run id> <value>");
}

if (operation === "code-update") {
  updateCodeAgentRunRecord(runId, () => ({
    metadata: { [value]: true },
  }));
} else if (operation === "code-event") {
  appendCodeAgentTranscriptEvent({
    id: value,
    runId,
    kind: "status",
    message: "Concurrent event",
  });
} else if (operation === "multi-event") {
  appendMultiFrontierParticipantEvent({
    id: value,
    collaborationId: runId,
    participantId: "codex",
    generation: 1,
    permission: "workspace_write",
  });
} else if (operation === "allowlist") {
  addCodeAgentCommandToAllowlist(value);
} else if (operation === "create-run-report-error") {
  // The store root is read before dropping privileges only to report denial.
  const root = process.env.AGENT_NATIVE_CODE_AGENTS_HOME ?? "";
  if (
    process.env.CODE_AGENT_WORKER_DROP_PRIVILEGES &&
    process.getuid?.() === 0
  ) {
    try {
      process.setgid?.(65534);
      process.setuid?.(65534);
    } catch {
      console.log(JSON.stringify({ privilegeDropFailed: true }));
      process.exit(0);
    }
  }
  let writeDenied = false;
  try {
    fs.accessSync(root, fs.constants.W_OK);
  } catch {
    writeDenied = true;
  }
  try {
    createCodeAgentRunRecord({ goalId: "task", title: value, cwd: "/repo" });
    console.log(JSON.stringify({ created: true, writeDenied }));
  } catch (error) {
    const failure = error as NodeJS.ErrnoException & {
      directory?: string;
      cause?: NodeJS.ErrnoException;
    };
    console.log(
      JSON.stringify({
        created: false,
        writeDenied,
        name: failure.name,
        code: failure.code,
        message: failure.message,
        directory: failure.directory,
        causeCode: failure.cause?.code,
        causeSyscall: failure.cause?.syscall,
        causePath: failure.cause?.path,
      }),
    );
  }
} else {
  throw new Error(`Unknown concurrency worker operation: ${operation}`);
}
