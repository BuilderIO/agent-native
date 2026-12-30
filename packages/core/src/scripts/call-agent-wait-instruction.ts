const EXISTING_TASK_RUNNING_MARKER = ' task is still running under taskId "';
const EXISTING_TASK_CONTINUE_MARKER = "Call call-agent again with ";

export function formatExistingTaskWaitInstruction(
  agentName: string,
  taskId: string,
  agentIdOrName: string,
): string {
  return (
    `The ${agentName}${EXISTING_TASK_RUNNING_MARKER}${taskId}". ` +
    `Do not send ${agentName} a new check-in or follow-up message; that would start duplicate work. ` +
    `${EXISTING_TASK_CONTINUE_MARKER}agent="${agentIdOrName}" and taskId="${taskId}" (omit message) to continue waiting for this same task.`
  );
}

/** True for `formatExistingTaskWaitInstruction` output (and false for `input-required` pauses). */
export function isPendingA2ATaskWaitResult(content: string): boolean {
  return (
    content.includes(EXISTING_TASK_RUNNING_MARKER) &&
    content.includes(EXISTING_TASK_CONTINUE_MARKER) &&
    content.includes('taskId="')
  );
}

export function formatInputRequiredWaitInstruction(
  agentName: string,
  terminal: {
    taskId?: string;
    responseText?: string;
  },
  agentIdOrName: string,
): string {
  const detail = terminal.responseText?.trim();
  if (!terminal.taskId) {
    return (
      (detail ? `${detail}\n\n` : "") +
      `Pending: The ${agentName} agent needs input before it can continue.`
    );
  }
  return (
    (detail ? `${detail}\n\n` : "") +
    `The ${agentName} agent is waiting for input under taskId "${terminal.taskId}". ` +
    `After providing or approving the requested input, call call-agent with agent="${agentIdOrName}" and taskId="${terminal.taskId}" (omit message) to continue this same task. Do not start a new message for this work.`
  );
}
