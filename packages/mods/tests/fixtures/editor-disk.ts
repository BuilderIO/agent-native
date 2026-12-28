import fs from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import { mock } from "node:test";

const available = new URL(import.meta.url).searchParams.get("bytes");
if (!available || !/^\d+$/.test(available))
  throw new Error("Missing fixture disk size");
mock.method(fs, "statfsSync", () => ({ bsize: 1, bavail: Number(available) }));
syncBuiltinESMExports();
