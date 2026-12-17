import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { noteExternalWrite } from "@agent-native/core/action";
import {
  listFileUploadProviders,
  type FileUploadProvider,
} from "@agent-native/core/file-upload";

export const CALENDAR_PROFILE_PHOTO_MAX_BYTES = 5 * 1024 * 1024;

const photoMimeExtensions = {
  "image/gif": "gif",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
} as const;

const photoExtensionMimeTypes = {
  gif: "image/gif",
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
} as const;

const photoFilePattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(?:gif|jpg|png|webp)$/i;

export class CalendarProfilePhotoNotFoundError extends Error {
  constructor() {
    super("Calendar profile photo not found.");
    this.name = "CalendarProfilePhotoNotFoundError";
  }
}

export function calendarProfilePhotoOwnerHash(email: string): string {
  return createHash("sha256").update(email.trim().toLowerCase()).digest("hex");
}

export async function readCalendarProfilePhoto(
  storageDir: string,
  input: {
    email: string;
    ownerHash: string;
    fileName: string;
  },
): Promise<{ bytes: Buffer; mimeType: string }> {
  if (
    input.ownerHash !== calendarProfilePhotoOwnerHash(input.email) ||
    !photoFilePattern.test(input.fileName)
  ) {
    throw new CalendarProfilePhotoNotFoundError();
  }

  const parts = input.fileName.split(".");
  const extension = parts[parts.length - 1];
  if (!extension || !(extension in photoExtensionMimeTypes)) {
    throw new CalendarProfilePhotoNotFoundError();
  }

  try {
    const bytes = await readFile(
      join(storageDir, input.ownerHash, input.fileName),
    );
    return {
      bytes,
      mimeType:
        photoExtensionMimeTypes[
          extension as keyof typeof photoExtensionMimeTypes
        ],
    };
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") {
      throw new CalendarProfilePhotoNotFoundError();
    }
    throw error;
  }
}

function parseCalendarProfilePhotoUrl(
  url: string,
  urlPrefix: string,
): { ownerHash: string; fileName: string } | null {
  if (!URL.canParse(url, "http://calendar.local")) return null;
  const parsed = new URL(url, "http://calendar.local");
  if (parsed.origin !== "http://calendar.local") return null;
  const prefix = `${urlPrefix}/`;
  if (!parsed.pathname.startsWith(prefix)) return null;
  const [ownerHash, fileName, ...extra] = parsed.pathname
    .slice(prefix.length)
    .split("/");
  if (
    extra.length > 0 ||
    !ownerHash ||
    !/^[0-9a-f]{64}$/.test(ownerHash) ||
    !fileName ||
    !photoFilePattern.test(fileName)
  ) {
    return null;
  }
  return { ownerHash, fileName };
}

export function createCalendarProfilePhotoStorageProvider(input: {
  storageDir: string;
  appBasePath: string;
  shouldUseFallback: () => Promise<boolean>;
}): FileUploadProvider {
  const basePath = input.appBasePath.replace(/\/$/, "");
  const urlPrefix = `${basePath}/calendar-profile-photo`;
  const provider: FileUploadProvider = {
    id: "calendar-2-local-profile-photo",
    name: "Calendar local profile photos",
    isConfigured: () => false,
    isConfiguredForRequest: input.shouldUseFallback,
    isOwnedUrl: (url) => parseCalendarProfilePhotoUrl(url, urlPrefix) !== null,
    upload: async ({ data, mimeType, ownerEmail }) => {
      if (!ownerEmail)
        throw new Error("Profile photo upload requires a signed-in user.");
      if (!(mimeType && mimeType in photoMimeExtensions)) {
        throw new Error("Unsupported Calendar profile photo type.");
      }
      if (data.byteLength > CALENDAR_PROFILE_PHOTO_MAX_BYTES) {
        throw new Error("Calendar profile photos cannot exceed 5MB.");
      }

      const ownerHash = calendarProfilePhotoOwnerHash(ownerEmail);
      const extension =
        photoMimeExtensions[mimeType as keyof typeof photoMimeExtensions];
      const fileName = `${randomUUID()}.${extension}`;
      noteExternalWrite("local-disk");
      await mkdir(join(input.storageDir, ownerHash), {
        recursive: true,
        mode: 0o700,
      });
      noteExternalWrite("local-disk");
      await writeFile(join(input.storageDir, ownerHash, fileName), data, {
        flag: "wx",
        mode: 0o600,
      });

      return {
        url: `${urlPrefix}/${ownerHash}/${fileName}`,
        id: `${ownerHash}/${fileName}`,
        provider: provider.id,
      };
    },
    delete: async ({ url }) => {
      const parsed = parseCalendarProfilePhotoUrl(url, urlPrefix);
      if (!parsed) return false;
      noteExternalWrite("local-disk");
      await rm(join(input.storageDir, parsed.ownerHash, parsed.fileName), {
        force: true,
      });
      return true;
    },
  };
  return provider;
}

export async function shouldUseCalendarProfilePhotoFallback(
  localProvider: FileUploadProvider,
  getBuilderUploadStatus: () => Promise<{ builderUploadConfigured: boolean }>,
): Promise<boolean> {
  for (const provider of listFileUploadProviders()) {
    if (provider === localProvider) continue;
    if (provider.isConfigured()) return false;
    if (
      provider.isConfiguredForRequest &&
      (await provider.isConfiguredForRequest())
    ) {
      return false;
    }
  }
  return !(await getBuilderUploadStatus()).builderUploadConfigured;
}
