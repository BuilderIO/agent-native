export type ParticipantPhoto = Readonly<{
  url: string;
  source: "google-contact" | "session";
  isDefault?: boolean;
}>;

export function participantPhotoURL(value: unknown): string | undefined {
  if (typeof value !== "string" || /[\u0000-\u001f\u007f]/.test(value))
    return undefined;
  try {
    const url = new URL(value.trim());
    return (url.protocol === "https:" || url.protocol === "http:") &&
      !url.username &&
      !url.password
      ? url.href
      : undefined;
  } catch {
    return undefined;
  }
}

export function readParticipantPhoto(
  value: unknown,
): ParticipantPhoto | undefined {
  if (!value || typeof value !== "object") return undefined;
  const url = participantPhotoURL(Reflect.get(value, "url"));
  const source: unknown = Reflect.get(value, "source");
  if (!url || (source !== "google-contact" && source !== "session"))
    return undefined;
  const isDefault: unknown = Reflect.get(value, "isDefault");
  return {
    url,
    source,
    ...(typeof isDefault === "boolean" ? { isDefault } : {}),
  };
}

/** Contact resolution cannot confer the active session's image identity. */
export function readContactPhoto(value: unknown): ParticipantPhoto | undefined {
  const photo = readParticipantPhoto(value);
  return photo?.source === "google-contact" ? photo : undefined;
}
