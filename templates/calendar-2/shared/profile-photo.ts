import { z } from "zod";

export const CALENDAR_PROFILE_PHOTO_KEY = "calendar-2-profile-photo";
export const CALENDAR_PROFILE_PHOTO_MAX_BYTES = 5 * 1024 * 1024;
export const CALENDAR_PROFILE_PHOTO_TYPES = [
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
] as const;

/** Only a stored URL is persisted; image bytes and data: URLs never reach SQL. */
export const profilePhotoUrlSchema = z
  .string()
  .trim()
  .min(1)
  .max(2048)
  .refine(
    (value) => /^https?:\/\//i.test(value) || /^\/(?![\\/]|\s)/.test(value),
    {
      message: "Profile photo must be an http(s) or app-relative URL.",
    },
  );

export function parseProfilePhotoUrl(value: unknown): string | null {
  const record =
    value && typeof value === "object" ? (value as { url?: unknown }) : null;
  const parsed = profilePhotoUrlSchema.safeParse(record?.url);
  return parsed.success ? parsed.data : null;
}
