export const EXTENSION_VERSION = "0.1.0" as const;

export const NATIVE_HOST_NAME = "com.agent_native.research" as const;

export const FIREFOX_EXTENSION_ID = "research@agent-native.com" as const;

export const MAX_NATIVE_TEXT_CHARS = 8_000 as const;

// Public unpacked-extension SPKI DER identity (RSA-2048); no signing private key is stored.
export const CHROMIUM_EXTENSION_PUBLIC_KEY =
  "MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAoWlEl5YAgknqkiaAQWubrt2/OyriYK0ECi/zBVbeaQxagZ97Agj+OHWleHuUEpfySiDEfD0x1cFcKCF8Q+0CATbN+6qU2UsGxGKNlbXEDBrMSd3iUlG/5GAxfzL+rda0ufAhYehl+oycBP7sB0692SM0HMPqyBY7Y1xAI06JolAeOhJPBZfA3xoMlxyqkgo2mo1SwVY8CcCp3gN25jdvW7iwEmfkyaU5eatsl20DT3qyhbVFaeSyKzCHP9yS/mJ0+9V95UVzEB7UPhSPP5++61MQm0XvySwhZslNxgsZKbx9XLr57t6fTL23AWt7JVJZSyCTZ5+7Lj0I3wucvfiV9wIDAQAB" as const;

export const CHROMIUM_EXTENSION_ID =
  "gaocknboandaoednndglmedoojbmkobm" as const;

export const CHROMIUM_ALLOWED_ORIGIN =
  `chrome-extension://${CHROMIUM_EXTENSION_ID}/` as const;

/**
 * Pure Web/Node helper to convert the first 16 bytes of a SHA-256 digest
 * into Chromium's 32-character a-p extension ID alphabet.
 */
export function chromiumIdFromSha256Bytes(digest: Uint8Array): string {
  if (digest.length < 16) {
    throw new Error("SHA-256 digest must contain at least 16 bytes");
  }
  let id = "";
  for (let i = 0; i < 16; i += 1) {
    const byte = digest[i] ?? 0;
    id += String.fromCharCode(97 + ((byte >> 4) & 0x0f));
    id += String.fromCharCode(97 + (byte & 0x0f));
  }
  return id;
}
