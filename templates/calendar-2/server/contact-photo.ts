import {
  participantPhotoURL,
  type ParticipantPhoto,
} from "../shared/participant-photo.js";

/** People fields are unordered; a valid primary or sole candidate is unambiguous. */
export function googleContactPhoto(
  photos: unknown,
): ParticipantPhoto | undefined {
  if (!Array.isArray(photos)) return undefined;
  const candidates = photos.flatMap((photo: unknown) => {
    if (!photo || typeof photo !== "object") return [];
    const url = participantPhotoURL(Reflect.get(photo, "url"));
    if (!url) return [];
    const metadata: unknown = Reflect.get(photo, "metadata");
    const primary =
      !!metadata &&
      typeof metadata === "object" &&
      Reflect.get(metadata, "primary") === true;
    const isDefault: unknown = Reflect.get(photo, "default");
    return [
      {
        primary,
        value: {
          url,
          source: "google-contact" as const,
          ...(typeof isDefault === "boolean" ? { isDefault } : {}),
        },
      },
    ];
  });
  const primary = candidates.filter((candidate) => candidate.primary);
  return primary.length === 1
    ? primary[0]?.value
    : candidates.length === 1
      ? candidates[0]?.value
      : undefined;
}
