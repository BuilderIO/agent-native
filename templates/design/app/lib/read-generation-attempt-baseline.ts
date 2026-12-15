import { callAction } from "@agent-native/core/client/hooks";

export async function readGenerationAttemptBaseline(
  designId: string,
): Promise<string | null | undefined> {
  try {
    const result = await callAction(
      "get-design-generation-output",
      { designId, readBaseline: true },
      { method: "GET" },
    );
    return result.status === "baseline" ? result.attemptId : undefined;
  } catch {
    return undefined;
  }
}
