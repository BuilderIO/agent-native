// @effect-diagnostics nodeBuiltinImport:off -- Electron main prepares private app homes and launch settings.
import * as NodeFS from "node:fs";
import * as NodeFSP from "node:fs/promises";
import * as NodePath from "node:path";

export async function privateDirectory(path: string) {
  await NodeFSP.mkdir(path, { recursive: true, mode: 0o700 });
  if (!(await NodeFSP.lstat(path)).isDirectory()) {
    throw new Error("The music app profile must use real directories.");
  }
}

export function readPreference(path: string) {
  const { O_RDONLY, O_NOFOLLOW, O_NONBLOCK } = NodeFS.constants;
  const fd = NodeFS.openSync(path, O_RDONLY | O_NOFOLLOW | O_NONBLOCK);
  try {
    const stat = NodeFS.fstatSync(fd);
    if (!stat.isFile() || stat.nlink !== 1 || stat.size > 4096) {
      throw new Error("Expected a private settings file up to 4 KiB.");
    }
    const bytes = Buffer.alloc(stat.size + 1);
    if (NodeFS.readSync(fd, bytes) !== stat.size)
      throw new Error("Settings changed. Try again.");
    return bytes.toString("utf8", 0, stat.size);
  } finally {
    NodeFS.closeSync(fd);
  }
}

export async function prepareMusicHome(profile: string) {
  await privateDirectory(NodePath.dirname(profile));
  await privateDirectory(profile);
  await Promise.all(
    ["Documents", "Library", "tmp"].map((name) =>
      privateDirectory(NodePath.join(profile, name)),
    ),
  );
}

export function musicHomeEnv(profile: string) {
  return {
    HOME: profile,
    CFFIXED_USER_HOME: profile,
    TMPDIR: NodePath.join(profile, "tmp") + NodePath.sep,
    PATH: "/usr/bin:/bin:/usr/sbin:/sbin",
    LANG: "en_US.UTF-8",
  };
}

export function musicProfile<T>(
  file: string,
  initial: T,
  parse: (content: string) => T,
) {
  const editableRelativeDir = "../preferences";
  const folder = (profile: string) =>
    NodePath.resolve(profile, editableRelativeDir);
  return {
    settings: {
      guardWhileRunning: true,
      preserveLiveManagedStateOnRollback: true,
      editableRelativeDir,
      editableFiles: [file],
      validateEditableFile: (_name: string, content: string) => {
        if (Buffer.byteLength(content) > 4096)
          throw new Error("Settings exceed 4 KiB.");
        parse(content);
      },
    },
    async prepare(profile: string) {
      await prepareMusicHome(profile);
      await privateDirectory(folder(profile));
      try {
        await NodeFSP.writeFile(
          NodePath.join(folder(profile), file),
          JSON.stringify(initial) + "\n",
          {
            flag: "wx",
            mode: 0o600,
          },
        );
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
      }
    },
    read(profile: string) {
      if (!NodeFS.lstatSync(folder(profile)).isDirectory())
        throw new Error("Invalid preferences folder.");
      return parse(readPreference(NodePath.join(folder(profile), file)));
    },
    env: musicHomeEnv,
  };
}
