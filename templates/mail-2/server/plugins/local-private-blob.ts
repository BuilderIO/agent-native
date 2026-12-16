import { randomUUID } from "node:crypto";

import {
  listPrivateBlobProviders,
  PrivateBlobError,
  registerPrivateBlobProvider,
  type PrivateBlobHandle,
  type PrivateBlobProvider,
} from "@agent-native/core/private-blob";

const PROVIDER_ID = "mail-2-local";
const HANDLE_PREFIX = "mail2-local:v1:";

interface LocalBlob {
  data: Uint8Array;
  mimeType?: string;
}

interface LocalBlobDescriptor {
  key: string;
  mimeType?: string;
  size: number;
}

const blobs = new Map<string, LocalBlob>();

function localStorageEnabled(): boolean {
  return process.env.NODE_ENV !== "production";
}

function toBytes(data: Uint8Array | Buffer): Uint8Array {
  return data instanceof Uint8Array
    ? new Uint8Array(data)
    : new Uint8Array(data);
}

function encodeHandle(descriptor: LocalBlobDescriptor): string {
  return (
    HANDLE_PREFIX +
    Buffer.from(JSON.stringify(descriptor)).toString("base64url")
  );
}

function decodeHandle(id: string): LocalBlobDescriptor {
  if (!id.startsWith(HANDLE_PREFIX))
    throw new PrivateBlobError(
      "Local private blob handle is invalid",
      "corrupt",
    );
  let parsed: unknown;
  try {
    parsed = JSON.parse(
      Buffer.from(id.slice(HANDLE_PREFIX.length), "base64url").toString("utf8"),
    );
  } catch (error) {
    throw new PrivateBlobError(
      "Local private blob handle is invalid",
      "corrupt",
      { cause: error },
    );
  }
  if (
    typeof parsed !== "object" ||
    parsed === null ||
    typeof (parsed as { key?: unknown }).key !== "string"
  )
    throw new PrivateBlobError(
      "Local private blob handle is invalid",
      "corrupt",
    );
  return parsed as LocalBlobDescriptor;
}

async function cloudStorageConfigured(): Promise<boolean> {
  for (const provider of listPrivateBlobProviders()) {
    if (provider.id === PROVIDER_ID || provider.handles) continue;
    try {
      if (provider.isConfigured()) return true;
      if (
        provider.isConfiguredForRequest &&
        (await provider.isConfiguredForRequest())
      )
        return true;
    } catch {
      continue;
    }
  }
  return false;
}

export const mailLocalPrivateBlobProvider: PrivateBlobProvider = {
  id: PROVIDER_ID,
  name: "Mail local development storage",
  handles: () => true,
  isConfigured: () => false,
  isConfiguredForRequest: async () =>
    localStorageEnabled() && !(await cloudStorageConfigured()),
  async put(input) {
    const data = toBytes(input.data);
    const key = randomUUID();
    blobs.set(key, {
      data,
      ...(input.mimeType ? { mimeType: input.mimeType } : {}),
    });
    return {
      id: encodeHandle({
        key,
        size: data.byteLength,
        ...(input.mimeType ? { mimeType: input.mimeType } : {}),
      }),
      provider: PROVIDER_ID,
      opaque: true,
      encrypted: false,
      size: data.byteLength,
      createdAt: new Date().toISOString(),
      ...(input.mimeType ? { mimeType: input.mimeType } : {}),
    };
  },
  async read(handle: PrivateBlobHandle) {
    const descriptor = decodeHandle(handle.id);
    const blob = blobs.get(descriptor.key);
    if (!blob)
      throw new PrivateBlobError(
        "Local private blob was not found",
        "not_found",
      );
    const mimeType = blob.mimeType ?? handle.mimeType;
    return {
      data: blob.data,
      handle,
      ...(mimeType ? { mimeType } : {}),
    };
  },
  async delete(handle: PrivateBlobHandle) {
    const descriptor = decodeHandle(handle.id);
    const deleted = blobs.delete(descriptor.key);
    return {
      deleted,
      provider: PROVIDER_ID,
      ...(deleted ? {} : { reason: "Local private blob was not found" }),
    };
  },
};

export default function registerMailLocalPrivateBlob(): void {
  registerPrivateBlobProvider(mailLocalPrivateBlobProvider);
}
