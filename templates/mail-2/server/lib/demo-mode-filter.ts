import { readMailDemoGate, type DemoThreadRow } from "./mail-demo-mode.js";

export async function filterDemoModeVisibleThreadIds(input: {
  ownerEmail: string;
  accountEmail: string;
  threads: readonly DemoThreadRow[];
}): Promise<ReadonlySet<string>> {
  const gate = await readMailDemoGate(input.ownerEmail);
  const visible = gate
    ? await gate.keepThreads(input.accountEmail, input.threads)
    : input.threads;
  return new Set(visible.map(({ threadId }) => threadId));
}
