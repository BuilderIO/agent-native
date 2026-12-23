import crypto from "crypto";
import fs from "fs";
import os from "os";
import path from "path";

import { getSession } from "@agent-native/core/server";
import {
  defineEventHandler,
  getRequestHeader,
  readBody,
  readMultipartFormData,
  setResponseStatus,
} from "h3";
import { nanoid } from "nanoid";

import { capExtractedUploadText } from "../../shared/upload-limits.js";
import {
  MAX_UPLOAD_BYTES,
  MAX_UPLOAD_FILES_PER_REQUEST,
  MAX_UPLOAD_MB,
  TOTAL_BODY_LIMIT,
} from "../lib/request-body-limits.js";

function isServerlessRuntime(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(
    env.NETLIFY ||
    env.VERCEL ||
    env.AWS_LAMBDA_FUNCTION_NAME ||
    env.LAMBDA_TASK_ROOT ||
    env.CF_PAGES,
  );
}

export function uploadsRootForRuntime(
  cwd = process.cwd(),
  env: NodeJS.ProcessEnv = process.env,
): string {
  const baseDir = isServerlessRuntime(env)
    ? path.join(os.tmpdir(), "agent-native-design")
    : cwd;
  return path.join(baseDir, "data", "uploads");
}

const UPLOADS_ROOT = uploadsRootForRuntime();
const MAX_EXTRACTED_TEXT_CHARS = 60_000;
const TEXT_EXTENSIONS = new Set([
  ".html",
  ".css",
  ".js",
  ".jsx",
  ".ts",
  ".tsx",
  ".json",
  ".txt",
  ".md",
  ".csv",
]);
const ALLOWED_EXTENSIONS = new Set([
  ".html",
  ".css",
  ".js",
  ".jsx",
  ".ts",
  ".tsx",
  ".json",
  ".txt",
  ".md",
  ".csv",
  ".pdf",
  ".docx",
  ".pptx",
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".gif",
]);

function tenantUploadDir(email: string): string {
  const key = crypto
    .createHash("sha256")
    .update(email.trim().toLowerCase())
    .digest("hex")
    .slice(0, 24);
  return path.join(UPLOADS_ROOT, key);
}

function safeFilename(originalName: string): string | null {
  const ext = path.extname(originalName).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) return null;
  return `${nanoid()}${ext}`;
}

function ascii(data: Uint8Array, start: number, end: number): string {
  return Buffer.from(data.subarray(start, end)).toString("ascii");
}

function hasExpectedSignature(ext: string, data: Uint8Array): boolean {
  if (ext === ".pdf") return ascii(data, 0, 5) === "%PDF-";
  if (ext === ".pptx" || ext === ".docx") {
    return data[0] === 0x50 && data[1] === 0x4b;
  }
  if (ext === ".png") {
    return (
      data[0] === 0x89 &&
      data[1] === 0x50 &&
      data[2] === 0x4e &&
      data[3] === 0x47
    );
  }
  if (ext === ".jpg" || ext === ".jpeg") {
    return data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff;
  }
  if (ext === ".gif") {
    const header = ascii(data, 0, 6);
    return header === "GIF87a" || header === "GIF89a";
  }
  if (ext === ".webp") {
    return ascii(data, 0, 4) === "RIFF" && ascii(data, 8, 12) === "WEBP";
  }
  return !data.subarray(0, 4096).includes(0);
}

type ExtractedUploadText = {
  textContent?: string;
  textTruncated?: boolean;
  textUnreadable?: boolean;
  textUnsupported?: boolean;
};

function truncateExtractedText(text: string): ExtractedUploadText {
  const normalized = text.replace(/\0/g, "").trim();
  if (!normalized) return {};
  if (normalized.length <= MAX_EXTRACTED_TEXT_CHARS) {
    return { textContent: normalized };
  }
  return {
    textContent: normalized.slice(0, MAX_EXTRACTED_TEXT_CHARS),
    textTruncated: true,
  };
}

export async function extractUploadText(
  ext: string,
  data: Uint8Array,
): Promise<ExtractedUploadText> {
  if (TEXT_EXTENSIONS.has(ext)) {
    try {
      return truncateExtractedText(
        new TextDecoder("utf-8", { fatal: true }).decode(data),
      );
    } catch {
      return { textUnreadable: true };
    }
  }

  if (ext === ".pdf") {
    try {
      const { PDFParse } = await import("pdf-parse");
      const pdf = new PDFParse({ data: new Uint8Array(data) });
      try {
        const result = await pdf.getText();
        return truncateExtractedText(result.text ?? "");
      } finally {
        await pdf.destroy();
      }
    } catch {
      return { textUnreadable: true };
    }
  }

  return ext === ".docx" || ext === ".pptx" ? { textUnsupported: true } : {};
}

type UploadedFileResult = {
  path: string;
  originalName: string;
  filename: string;
  type: string;
  size: number;
  textContent?: string;
  textTruncated?: boolean;
  textUnreadable?: boolean;
  textUnsupported?: boolean;
};

type InternalUploadedFileResult = UploadedFileResult & {
  _destPath: string;
};

export const uploadFiles = defineEventHandler(async (event) => {
  const session = await getSession(event).catch(() => null);
  if (!session?.email) {
    setResponseStatus(event, 401);
    return { error: "Unauthorized" };
  }

  const contentLength = Number(
    getRequestHeader(event, "content-length") ?? "0",
  );
  if (contentLength > TOTAL_BODY_LIMIT) {
    setResponseStatus(event, 413);
    return { error: "Request body too large" };
  }

  const parts = await readMultipartFormData(event);
  const fileParts = parts?.filter((p) => p.name === "files" && p.data) ?? [];

  if (fileParts.length === 0) {
    setResponseStatus(event, 400);
    return { error: "No files uploaded" };
  }

  if (fileParts.length > MAX_UPLOAD_FILES_PER_REQUEST) {
    setResponseStatus(event, 413);
    return {
      error: `Too many files (max ${MAX_UPLOAD_FILES_PER_REQUEST})`,
    };
  }

  const totalBytes = fileParts.reduce((sum, p) => sum + p.data.length, 0);
  if (totalBytes > MAX_UPLOAD_BYTES) {
    setResponseStatus(event, 413);
    return {
      error: `Attachments are too large (max ${MAX_UPLOAD_MB} MB total)`,
    };
  }

  const results = await Promise.allSettled<InternalUploadedFileResult>(
    fileParts.map(async (part) => {
      const originalName = part.filename || "upload";
      const filename = safeFilename(originalName);
      if (!filename) {
        throw new Error(
          "Unsupported file type. Allowed: code, docs, text, JSON, CSV, and raster images.",
        );
      }
      const ext = path.extname(filename).toLowerCase();
      if (!hasExpectedSignature(ext, part.data)) {
        throw new Error(`File contents do not match ${ext} upload type`);
      }
      const uploadDir = tenantUploadDir(session.email);
      await fs.promises.mkdir(uploadDir, { recursive: true });
      const destPath = path.join(uploadDir, filename);
      await fs.promises.writeFile(destPath, part.data);
      const extracted = await extractUploadText(ext, part.data);

      return {
        path: filename,
        originalName,
        filename,
        type: part.type || "application/octet-stream",
        size: part.data.length,
        ...extracted,
        _destPath: destPath,
      };
    }),
  );

  const failures = results.filter((r) => r.status === "rejected");
  if (failures.length > 0) {
    const writtenPaths = results
      .filter((r) => r.status === "fulfilled")
      .map(
        (r) =>
          (r as PromiseFulfilledResult<InternalUploadedFileResult>).value
            ._destPath,
      );
    await Promise.allSettled(writtenPaths.map((p) => fs.promises.unlink(p)));

    const firstError = (failures[0] as PromiseRejectedResult).reason;
    setResponseStatus(event, 400);
    return {
      error:
        firstError instanceof Error ? firstError.message : "Invalid upload",
    };
  }

  return capExtractedUploadText(
    results.map((r) => {
      const { _destPath: _unused, ...rest } = (
        r as PromiseFulfilledResult<InternalUploadedFileResult>
      ).value;
      return rest;
    }),
  );
});

export const deleteUploadedFile = defineEventHandler(async (event) => {
  // coercion-ok: an unreadable session is intentionally treated as unauthenticated.
  const session = await getSession(event).catch(() => null);
  if (!session?.email) {
    setResponseStatus(event, 401);
    return { error: "Unauthorized" };
  }

  // coercion-ok: malformed JSON is reported as the existing missing-path 400.
  const body = (await readBody(event).catch(() => null)) as {
    path?: unknown;
  } | null;
  if (typeof body?.path !== "string" || !body.path) {
    setResponseStatus(event, 400);
    return { error: "Uploaded file path is required" };
  }

  const uploadDir = path.resolve(tenantUploadDir(session.email));
  const candidate = path.resolve(uploadDir, body.path);
  if (path.dirname(candidate) !== uploadDir) {
    setResponseStatus(event, 400);
    return { error: "Invalid uploaded file reference" };
  }

  try {
    await fs.promises.unlink(candidate);
    return { deleted: true };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return { deleted: false };
    }
    setResponseStatus(event, 500);
    return { error: "Could not delete uploaded file" };
  }
});
