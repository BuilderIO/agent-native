const ENCODED_WORD = /=\?([^?\s]+)\?([BbQq])\?([^?\s]*)\?=/g;
const ADJACENT_ENCODED_WORDS = /(\?=[ \t\r\n]+)(?==\?)/g;

function normalizeCharset(charset: string | null | undefined): string {
  const cleaned = (charset ?? "")
    .trim()
    .replace(/^["']|["']$/g, "")
    .split("*")[0]
    ?.trim()
    .toLowerCase();
  if (!cleaned) return "utf-8";
  if (cleaned === "utf8") return "utf-8";
  if (cleaned === "latin1" || cleaned === "latin-1") return "iso-8859-1";
  if (cleaned === "cp1252") return "windows-1252";
  if (cleaned === "us-ascii" || cleaned === "ascii") return "utf-8";
  return cleaned;
}

export function decodeCharsetBytes(
  bytes: Uint8Array,
  charset?: string | null,
): string {
  const normalized = normalizeCharset(charset);
  try {
    return new TextDecoder(normalized, { fatal: false }).decode(bytes);
  } catch {
    return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
  }
}

export function extractCharsetFromContentType(
  contentType: string | undefined,
): string | undefined {
  if (!contentType) return undefined;
  const match =
    /(?:^|;)\s*charset\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s;]+))/i.exec(
      contentType,
    );
  const value = match?.[1] ?? match?.[2] ?? match?.[3];
  return value?.trim() || undefined;
}

function decodeBase64Word(payload: string): Uint8Array | null {
  const compact = payload.replace(/\s+/g, "");
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(compact)) return null;
  if (typeof Buffer !== "undefined") {
    return Uint8Array.from(Buffer.from(compact, "base64"));
  }
  const binary = atob(compact);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
  return out;
}

function decodeQWord(payload: string): Uint8Array {
  const out: number[] = [];
  for (let i = 0; i < payload.length; i += 1) {
    const ch = payload[i]!;
    if (ch === "_") {
      out.push(0x20);
    } else if (
      ch === "=" &&
      i + 2 < payload.length &&
      /^[0-9a-fA-F]{2}$/.test(payload.slice(i + 1, i + 3))
    ) {
      out.push(parseInt(payload.slice(i + 1, i + 3), 16));
      i += 2;
    } else {
      out.push(ch.charCodeAt(0) & 0xff);
    }
  }
  return new Uint8Array(out);
}

export function decodeRfc2047(value: string): string {
  if (!value.includes("=?")) return value;
  const collapsed = value.replace(ADJACENT_ENCODED_WORDS, "?=");
  return collapsed.replace(
    ENCODED_WORD,
    (whole, charset: string, encoding: string, payload: string) => {
      try {
        const bytes =
          encoding.toUpperCase() === "B"
            ? decodeBase64Word(payload)
            : decodeQWord(payload);
        if (!bytes) return whole;
        return decodeCharsetBytes(bytes, charset);
      } catch {
        return whole;
      }
    },
  );
}

function decodePercentBytes(encoded: string): Uint8Array {
  const out: number[] = [];
  for (let i = 0; i < encoded.length; i += 1) {
    const ch = encoded[i]!;
    if (
      ch === "%" &&
      i + 2 < encoded.length &&
      /^[0-9a-fA-F]{2}$/.test(encoded.slice(i + 1, i + 3))
    ) {
      out.push(parseInt(encoded.slice(i + 1, i + 3), 16));
      i += 2;
    } else {
      out.push(ch.charCodeAt(0) & 0xff);
    }
  }
  return new Uint8Array(out);
}

function parseHeaderParams(headerValue: string): Map<string, string> {
  const params = new Map<string, string>();
  const parts = headerValue.split(/;(?=(?:[^"]*"[^"]*")*[^"]*$)/).slice(1);
  for (const part of parts) {
    const eq = part.indexOf("=");
    if (eq <= 0) continue;
    const key = part.slice(0, eq).trim().toLowerCase();
    let rawVal = part.slice(eq + 1).trim();
    if (rawVal.startsWith('"') && rawVal.endsWith('"') && rawVal.length >= 2) {
      rawVal = rawVal.slice(1, -1).replace(/\\(.)/g, "$1");
    }
    if (key && !params.has(key)) params.set(key, rawVal);
  }
  return params;
}

function extractParamValue(
  headerValue: string | undefined,
  baseName: string,
): string | undefined {
  if (!headerValue) return undefined;
  const params = parseHeaderParams(headerValue);
  const directExt = params.get(`${baseName}*`);
  if (directExt) {
    const firstQuote = directExt.indexOf("'");
    const secondQuote =
      firstQuote >= 0 ? directExt.indexOf("'", firstQuote + 1) : -1;
    if (firstQuote >= 0 && secondQuote > firstQuote) {
      const charset = directExt.slice(0, firstQuote);
      const encoded = directExt.slice(secondQuote + 1);
      return decodeCharsetBytes(decodePercentBytes(encoded), charset);
    }
    return decodeCharsetBytes(decodePercentBytes(directExt), "utf-8");
  }

  const sections: Array<{ index: number; value: string; extended: boolean }> =
    [];
  for (const [key, val] of params.entries()) {
    const match = new RegExp(`^${baseName}\\*(\\d+)(\\*?)$`).exec(key);
    if (!match) continue;
    sections.push({
      index: Number(match[1]),
      value: val,
      extended: match[2] === "*",
    });
  }
  if (sections.length > 0) {
    sections.sort((a, b) => a.index - b.index);
    const hasExtended = sections.some((section) => section.extended);
    const joined = sections.map((section) => section.value).join("");
    if (hasExtended) {
      const firstQuote = joined.indexOf("'");
      const secondQuote =
        firstQuote >= 0 ? joined.indexOf("'", firstQuote + 1) : -1;
      if (firstQuote >= 0 && secondQuote > firstQuote) {
        const charset = joined.slice(0, firstQuote);
        const encoded = joined.slice(secondQuote + 1);
        return decodeCharsetBytes(decodePercentBytes(encoded), charset);
      }
      return decodeCharsetBytes(decodePercentBytes(joined), "utf-8");
    }
    return decodeRfc2047(joined);
  }

  const plain = params.get(baseName);
  return plain ? decodeRfc2047(plain) : undefined;
}

export function extractMimeFilename(
  headers: ReadonlyArray<{ name: string; value: string }> | undefined,
): string | undefined {
  if (!headers?.length) return undefined;
  const disposition = headers.find(
    (entry) => entry.name.toLowerCase() === "content-disposition",
  )?.value;
  const fromDisposition = extractParamValue(disposition, "filename");
  if (fromDisposition) return fromDisposition;
  const contentType = headers.find(
    (entry) => entry.name.toLowerCase() === "content-type",
  )?.value;
  return extractParamValue(contentType, "name");
}
