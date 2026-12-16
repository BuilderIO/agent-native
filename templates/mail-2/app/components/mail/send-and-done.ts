export async function sendAndMarkDone(
  send: () => Promise<{ status?: string; result?: { status?: string } }>,
  threadId: string | undefined,
  markDone: (threadId: string) => void,
): Promise<boolean> {
  const result = await send();
  if ((result.result?.status ?? result.status) !== "completed") return false;
  if (threadId) markDone(threadId);
  return true;
}
