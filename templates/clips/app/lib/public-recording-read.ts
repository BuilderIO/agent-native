export class PublicRecordingReadError extends Error {
  readonly status: number;
  constructor(status: number, message: unknown) {
    super(
      typeof message === "string" && message
        ? message
        : `Clip read failed with status ${status}`,
    );
    this.name = "PublicRecordingReadError";
    this.status = status;
  }
}

export async function readPublicRecording(
  response: Response,
  showingRecording: boolean,
) {
  // coercion-ok: an unreadable body still returns the reply's status, which the page shows
  const data = await response.json().catch(() => ({}));
  if (showingRecording && response.status >= 500) {
    throw new PublicRecordingReadError(response.status, data?.error);
  }
  return { ok: response.ok, status: response.status, data };
}
