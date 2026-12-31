// @effect-diagnostics nodeBuiltinImport:off -- Reject relocated libraries before spawning the signed desktop app.
import * as NodeFS from "node:fs";
import * as NodePath from "node:path";

import { musicManifest } from "./AudacityMixxxProfile.ts";

export const ANARLOG_NATIVE_MANIFEST = musicManifest({
  id: "anarlog",
  name: "Anarlog",
  version: "2.0.23",
  minDarwinMajor: 25,
  sourceUrl: "https://github.com/fastrepl/anarlog",
  license: "MIT",
  url: "https://github.com/BuilderIO/agent-native-desktop/releases/download/stock-anarlog-2.0.23-7353ba8cc433/Anarlog.dmg",
  bytes: 190_163_881,
  sha256: "7353ba8cc43346e6cb276811ee219ee1e719470dabe3392c04782821823b1d93",
  bundleName: "Anarlog.app",
  bundleId: "com.builder.agentnative.anarlog",
  executableName: "anarlog",
  teamId: "W3PMF2T3MW",
  // The managed build requires Desktop’s sandbox and the adjacent profile.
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
