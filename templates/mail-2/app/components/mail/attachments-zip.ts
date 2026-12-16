import { sanitizeAttachmentFilename } from "../../../shared/attachment-name";

const MAX_ZIP_ENTRIES = 0xffff;
const MAX_ZIP_BYTES = 0xffffffff;

const crcTable = new Uint32Array(256).map((_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit += 1)
    value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  return value >>> 0;
});

function crc32(bytes: Uint8Array) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    const tableValue = crcTable[(crc ^ byte) & 0xff];
    if (tableValue === undefined)
      throw new Error("crc32 table index out of range");
    crc = tableValue ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export function attachmentsZipName(
  subject: string,
  messageNumber: number | null,
) {
  if (!subject) return "attachments.zip";
  const stem = subject
    .toLowerCase()
    .replace(/\s\s?/g, "_")
    .replace(/[^\p{L}\p{N}_]/gu, "");
  if (!stem && messageNumber === null) return "attachments.zip";
  return messageNumber === null
    ? `${stem}.zip`
    : `${stem}_${messageNumber}.zip`;
}

export function uniqueAttachmentNames(names: string[]) {
  const used = new Map<string, number>();
  const unique = (rawName: string): string => {
    const name = sanitizeAttachmentFilename(rawName) || "untitled";
    const key = name.toLowerCase();
    const count = used.get(key);
    if (!count) {
      used.set(key, 1);
      return name;
    }
    const dot = name.lastIndexOf(".");
    const next =
      dot > 0
        ? `${name.slice(0, dot)} (${count})${name.slice(dot)}`
        : `${name} (${count})`;
    used.set(key, count + 1);
    return unique(next);
  };
  return names.map(unique);
}

export function createStoredZip(
  files: { name: string; bytes: Uint8Array }[],
  now = new Date(),
) {
  if (files.length > MAX_ZIP_ENTRIES)
    throw new RangeError("Too many files for one archive");
  const encoder = new TextEncoder();
  const safeNames = uniqueAttachmentNames(files.map((file) => file.name));
  const dosTime =
    (now.getHours() << 11) |
    (now.getMinutes() << 5) |
    Math.floor(now.getSeconds() / 2);
  const dosDate =
    ((Math.max(now.getFullYear(), 1980) - 1980) << 9) |
    ((now.getMonth() + 1) << 5) |
    now.getDate();
  const parts: Uint8Array[] = [];
  const directory: Uint8Array[] = [];
  let offset = 0;
  for (let index = 0; index < files.length; index += 1) {
    const file = files[index];
    if (!file) continue;
    const name =
      (safeNames[index] ?? "untitled")
        .replace(/[\u0000-\u001f\u007f]/g, "")
        .replace(/[\\/]+/g, "_")
        .replace(/\.\.+/g, ".") || "untitled";
    const { bytes } = file;
    const nameBytes = encoder.encode(name);
    const crc = crc32(bytes);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x0800, true);
    local.setUint16(10, dosTime, true);
    local.setUint16(12, dosDate, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, bytes.length, true);
    local.setUint32(22, bytes.length, true);
    local.setUint16(26, nameBytes.length, true);
    const entry = new DataView(new ArrayBuffer(46));
    entry.setUint32(0, 0x02014b50, true);
    entry.setUint16(4, 20, true);
    entry.setUint16(6, 20, true);
    entry.setUint16(8, 0x0800, true);
    entry.setUint16(12, dosTime, true);
    entry.setUint16(14, dosDate, true);
    entry.setUint32(16, crc, true);
    entry.setUint32(20, bytes.length, true);
    entry.setUint32(24, bytes.length, true);
    entry.setUint16(28, nameBytes.length, true);
    entry.setUint32(42, offset, true);
    parts.push(new Uint8Array(local.buffer), nameBytes, bytes);
    directory.push(new Uint8Array(entry.buffer), nameBytes);
    offset += 30 + nameBytes.length + bytes.length;
    if (offset > MAX_ZIP_BYTES) throw new RangeError("Archive is too large");
  }
  const directoryLength = directory.reduce((sum, part) => sum + part.length, 0);
  if (offset + directoryLength > MAX_ZIP_BYTES)
    throw new RangeError("Archive is too large");
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, directoryLength, true);
  end.setUint32(16, offset, true);
  const archive = new Uint8Array(offset + directoryLength + 22);
  let cursor = 0;
  for (const part of [...parts, ...directory, new Uint8Array(end.buffer)]) {
    archive.set(part, cursor);
    cursor += part.length;
  }
  return archive;
}
