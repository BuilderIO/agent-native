import { fileURLToPath } from "node:url";

import { getSession, runWithRequestContext } from "@agent-native/core/server";
import { createError, defineEventHandler, getRouterParam } from "h3";

import {
  CalendarProfilePhotoNotFoundError,
  readCalendarProfilePhoto,
} from "../../../calendar-profile-photo-storage.js";

const storageDir = fileURLToPath(
  new URL("../../../../data/uploads/calendar-profile-photos/", import.meta.url),
);

export default defineEventHandler(async (event) => {
  if (!import.meta.env?.DEV) {
    throw createError({ statusCode: 404, statusMessage: "Not found" });
  }

  const session = await getSession(event);
  const email = session?.email.trim().toLowerCase();
  if (!email) {
    throw createError({ statusCode: 401, statusMessage: "Unauthorized" });
  }

  return runWithRequestContext({ userEmail: email }, async () => {
    let photo: Awaited<ReturnType<typeof readCalendarProfilePhoto>>;
    try {
      photo = await readCalendarProfilePhoto(storageDir, {
        email,
        ownerHash: getRouterParam(event, "ownerHash") ?? "",
        fileName: getRouterParam(event, "fileName") ?? "",
      });
    } catch (error) {
      if (error instanceof CalendarProfilePhotoNotFoundError) {
        throw createError({ statusCode: 404, statusMessage: "Not found" });
      }
      throw error;
    }

    return new Response(new Uint8Array(photo.bytes), {
      headers: {
        "Cache-Control": "private, no-store",
        "Content-Type": photo.mimeType,
        "X-Content-Type-Options": "nosniff",
      },
    });
  });
});
