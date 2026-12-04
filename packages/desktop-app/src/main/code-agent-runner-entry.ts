import {
  executeApproveAlwaysCodeAgentApproval,
  executeDenyCodeAgentApproval,
  executeExistingCodeAgentRun,
  executePendingCodeAgentApproval,
} from "../../../core/src/cli/code-agent-executor.js";
import { allowDesktopChildComputerMcpLoopback } from "../../../core/src/mcp-client/remote-url.js";
import { dispatchCodeAgentRunnerCommand } from "./code-agent-runner-dispatch.js";
import { runCodeAgentRunnerWithSignal } from "./code-agent-runner.js";

async function run(): Promise<void> {
  allowDesktopChildComputerMcpLoopback(true);
  await runCodeAgentRunnerWithSignal(process, async (signal) => {
    await dispatchCodeAgentRunnerCommand(
      process.argv.slice(2),
      { stdout: process.stdout, signal },
      {
        run: (runId, options) =>
          executeExistingCodeAgentRun(runId, {
            ...options,
            streamToolOutputToStdout: false,
          }),
        approve: (runId, options) =>
          executePendingCodeAgentApproval(runId, {
            ...options,
            streamToolOutputToStdout: false,
          }),
        approveAlways: (runId, options) =>
          executeApproveAlwaysCodeAgentApproval(runId, {
            ...options,
            streamToolOutputToStdout: false,
          }),
        deny: (runId, options) =>
          executeDenyCodeAgentApproval(runId, {
            ...options,
            streamToolOutputToStdout: false,
          }),
      },
    );
  });
}

void run().catch((error) => {
  const message =
    error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.stderr.write(`${message}\n`);
  process.exitCode = 1;
});
