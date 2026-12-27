// @effect-diagnostics nodeBuiltinImport:off -- Reject relocated libraries before spawning the signed desktop app.
import * as NodeFS from "node:fs";
import * as NodePath from "node:path";

import { musicManifest } from "./AudacityMixxxProfile.ts";

export const ANARLOG_NATIVE_MANIFEST = musicManifest({
  id: "anarlog",
  name: "Anarlog",
  version: "2.0.22",
  minDarwinMajor: 25,
  sourceUrl: "https://github.com/fastrepl/anarlog",
  license: "MIT",
  url: "https://github.com/fastrepl/anarlog/releases/download/desktop_v2.0.22/anarlog-macos-aarch64.dmg",
  bytes: 189_623_682,
  sha256: "f35c36bab614b219d0522ef02be71ac096308984b57d517ec573ba252ca61196",
  bundleName: "Anarlog.app",
  bundleId: "com.hyprnote.stable",
  executableName: "anarlog",
  teamId: "6SLY7V277V",
  // An explicit profile selects sandbox mode on the signed stable channel.
  launch(profile) {
    const stat = (path: string) =>
      NodeFS.lstatSync(path, { throwIfNoEntry: false });
    if (stat(profile + ".storage.json"))
      throw new Error("Anarlog needs its original local library.");
    for (const suffix of ["", "-shm", "-wal", "-journal"]) {
      const file = stat(NodePath.join(profile, "library.sqlite" + suffix));
      if (file && (!file.isFile() || file.nlink !== 1))
        throw new Error("Anarlog needs private library files.");
    }
    const vault = stat(NodePath.join(profile, "vault"));
    if (vault && !vault.isDirectory())
      throw new Error("Anarlog needs a private vault directory.");
    return {
      args: ["--profile", profile],
      env: { DO_NOT_TRACK: "1" },
    };
  },
});
