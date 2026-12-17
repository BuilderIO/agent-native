export type ZoomMeetingRequest = {
  title?: string | undefined;
  start?: string | undefined;
  durationMinutes?: number | undefined;
  timeZone?: string | undefined;
};

const MAX_TOPIC_LENGTH = 200;

function zoomTopic(title: string | undefined): string | undefined {
  const clipped = title?.trim().slice(0, MAX_TOPIC_LENGTH);
  return clipped?.replace(/[\uD800-\uDBFF]$/u, "").trim() || undefined;
}

export function zoomMeetingRequest({
  title,
  start,
  end,
  timeZone,
}: {
  title?: string | undefined;
  start?: Date | null | undefined;
  end?: Date | null | undefined;
  timeZone?: string | undefined;
}): ZoomMeetingRequest {
  const topic = zoomTopic(title);
  if (!start) return { title: topic };
  const minutes = end
    ? Math.round((end.getTime() - start.getTime()) / 60_000)
    : 0;
  return {
    title: topic,
    start: start.toISOString().replace(/\.\d{3}Z$/u, "Z"),
    durationMinutes: minutes >= 1 && minutes <= 1440 ? minutes : undefined,
    timeZone: timeZone || undefined,
  };
}
