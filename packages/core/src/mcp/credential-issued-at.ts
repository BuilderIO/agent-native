export function isValidDelegatedMcpCredentialIssuedAt(input: {
  issuedAtMs: unknown;
  tokenIatMs?: unknown;
  nowMs?: number;
}): input is { issuedAtMs: number; tokenIatMs?: number; nowMs?: number } {
  const { issuedAtMs } = input;
  const nowMs = input.nowMs ?? Date.now();
  return (
    typeof issuedAtMs === "number" &&
    Number.isSafeInteger(issuedAtMs) &&
    issuedAtMs > 0 &&
    issuedAtMs <= nowMs + 1000 &&
    (input.tokenIatMs === undefined ||
      (typeof input.tokenIatMs === "number" &&
        Number.isFinite(input.tokenIatMs) &&
        issuedAtMs <= input.tokenIatMs + 1000))
  );
}
