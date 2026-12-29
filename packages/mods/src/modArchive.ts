import { crc32, deflateRawSync, inflateRawSync } from "node:zlib";

function check(ok: unknown, reason: string): asserts ok {
  if (!ok) throw new Error(reason);
}

// The package is the same three files in a folder, a ZIP or a repository.
export const limits = {
  "mod.json": 65536,
  "README.md": 131072,
  "changes.patch": 2097152,
} as const;
export const names = Object.keys(limits) as (keyof typeof limits)[];
export type Files = Record<keyof typeof limits, Buffer>;
export const maxZip = 4 * 1024 * 1024;

// Fixed order and timestamp, so one package always produces the same bytes.
export function zip(files: Files) {
  const locals: Buffer[] = [],
    central: Buffer[] = [];
  let offset = 0;
  for (const name of names) {
    check(files[name].length <= limits[name], name + " is too large to share");
    const data = files[name],
      packed = deflateRawSync(data);
    const fields = Buffer.alloc(26);
    fields.writeUInt16LE(20, 0); // version needed
    fields.writeUInt16LE(8, 4); // deflate
    fields.writeUInt16LE(0x21, 8); // 1980-01-01
    fields.writeUInt32LE(crc32(data), 10);
    fields.writeUInt32LE(packed.length, 14);
    fields.writeUInt32LE(data.length, 18);
    fields.writeUInt16LE(name.length, 22);
    const local = Buffer.alloc(4);
    local.writeUInt32LE(0x04034b50);
    locals.push(local, fields, Buffer.from(name), packed);
    const entry = Buffer.alloc(6);
    entry.writeUInt32LE(0x02014b50);
    entry.writeUInt16LE(20, 4);
    const tail = Buffer.alloc(14);
    tail.writeUInt32LE(offset, 10);
    central.push(entry, fields, tail, Buffer.from(name));
    offset += 30 + name.length + packed.length;
  }
  const directory = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(names.length, 8);
  end.writeUInt16LE(names.length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, directory, end]);
}

// Accepts only the ZIP written above. Entry names are matched against the three
// package files, so nothing in the archive ever chooses a path on disk.
export function unzip(bytes: Buffer): Files {
  const bad = "Expected a ZIP made by an-mod share";
  const end = bytes.length - 22;
  check(
    bytes.length <= maxZip &&
      end >= 0 &&
      bytes.readUInt32LE(end) === 0x06054b50 &&
      bytes.readUInt32LE(end + 4) === 0 &&
      bytes.readUInt16LE(end + 8) === names.length &&
      bytes.readUInt16LE(end + 10) === names.length &&
      bytes.readUInt16LE(end + 20) === 0,
    bad,
  );
  let at = bytes.readUInt32LE(end + 16);
  check(at + bytes.readUInt32LE(end + 12) === end, bad);
  const files: Partial<Files> = {};
  for (let i = 0; i < names.length; i++) {
    check(at + 46 <= end && bytes.readUInt32LE(at) === 0x02014b50, bad);
    const flags = bytes.readUInt16LE(at + 8),
      method = bytes.readUInt16LE(at + 10),
      crc = bytes.readUInt32LE(at + 16),
      packed = bytes.readUInt32LE(at + 20),
      size = bytes.readUInt32LE(at + 24),
      length = bytes.readUInt16LE(at + 28),
      local = bytes.readUInt32LE(at + 42);
    const entry = bytes.toString("utf8", at + 46, at + 46 + length);
    const name = names.find((n) => n === entry);
    check(
      name &&
        !files[name] &&
        !(flags & 1) &&
        (method === 0 || method === 8) &&
        size <= limits[name] &&
        local + 30 <= end &&
        bytes.readUInt32LE(local) === 0x04034b50,
      bad,
    );
    const start =
      local +
      30 +
      bytes.readUInt16LE(local + 26) +
      bytes.readUInt16LE(local + 28);
    check(
      start + packed <= bytes.readUInt32LE(end + 16) &&
        bytes.readUInt16LE(local + 8) === method &&
        bytes.readUInt16LE(local + 6) === flags &&
        bytes.readUInt16LE(local + 26) === length &&
        bytes.toString("utf8", local + 30, local + 30 + length) === name,
      bad,
    );
    const raw = bytes.subarray(start, start + packed);
    let data: Buffer;
    try {
      data =
        method === 8
          ? inflateRawSync(raw, { maxOutputLength: limits[name] })
          : raw;
    } catch {
      throw new Error(bad);
    }
    check(data.length === size && crc32(data) === crc, bad);
    files[name] = data;
    at +=
      46 + length + bytes.readUInt16LE(at + 30) + bytes.readUInt16LE(at + 32);
  }
  check(at === end, bad);
  return files as Files;
}
