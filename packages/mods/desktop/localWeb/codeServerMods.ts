// @effect-diagnostics nodeBuiltinImport:off -- Manage isolated VS Code extension files using Node.
import * as NodeCrypto from "node:crypto";
import * as NodeFSP from "node:fs/promises";
import * as NodePath from "node:path";

import { codeServerDesignMods } from "./codeServerDesign.ts";
import { reviewExtension, reviewScript } from "./codeServerRouteComments.ts";
import type { LocalWebMod } from "./types.ts";
const command = "agentNative.askSelection";
const when = "editorHasSelection";
const extension = {
  name: "ask-selection",
  publisher: "agent-native",
  displayName: "Ask about selected code",
  version: "1.0.0",
  engines: { vscode: "^1.90.0" },
  main: "./extension.js",
  capabilities: { untrustedWorkspaces: { supported: true } },
  contributes: {
    commands: [{ command, title: "Ask about selected code", enablement: when }],
    menus: {
      "editor/context": [{ command, when, group: "9_cutcopypaste@4" }],
      commandPalette: [{ command, when }],
    },
  },
};

const extensionScript = `const vscode = require("vscode");
exports.activate = (context) => {
  context.subscriptions.push(vscode.commands.registerTextEditorCommand(
    "${command}", async (editor) => {
      const snippets = editor.selections
        .filter(selection => !selection.isEmpty)
        .map(selection => editor.document.getText(selection));
      if (!snippets.length) return;
      const file = require("path").basename(editor.document.fileName);
      const code = snippets.join("\\n");
      const tick = String.fromCharCode(96);
      const fence = tick.repeat((code.match(/\\x60+/g) || []).reduce((max, run) => Math.max(max, run.length), 2) + 1);
      try {
        await vscode.env.clipboard.writeText("In " + file + ":\\n\\n" + fence + "\\n" + code + "\\n" + fence + "\\n");
        vscode.window.setStatusBarMessage("Selection copied. Paste it in chat.", 2500);
      } catch {
        vscode.window.showErrorMessage("Could not copy the selection. Check clipboard access and try again.");
      }
    }
  ));
};
`;

async function writeExtensionFile(path: string, data: string) {
  const temporary = path + "." + NodeCrypto.randomUUID();
  await NodeFSP.writeFile(temporary, data, { flag: "wx", mode: 0o600 });
  await NodeFSP.rename(temporary, path);
}

// Code OSS caches contributions by the profile index. Deleting just the extension leaves a stale command.
export function prepareAskSelection(profile: string, enabled: boolean) {
  return prepareExtension(profile, enabled, extension, extensionScript);
}

export function prepareRouteComments(profile: string, enabled: boolean) {
  return prepareExtension(profile, enabled, reviewExtension, reviewScript);
}

async function prepareExtension(
  profile: string,
  enabled: boolean,
  extension: { publisher: string; name: string; version: string },
  extensionScript: string,
) {
  const extensions = NodePath.join(profile, "extensions");
  const id = extension.publisher + "." + extension.name;
  const dir = NodePath.join(extensions, id);
  const index = NodePath.join(extensions, "extensions.json");
  const missing = (error: NodeJS.ErrnoException) => {
    if (error.code !== "ENOENT") throw error;
    return undefined;
  };
  const installed = await NodeFSP.lstat(dir).catch(missing);
  if (!enabled && !installed) return;
  if (installed && !installed.isDirectory())
    throw new Error("Invalid Code OSS extension directory.");
  const raw = await NodeFSP.readFile(index, "utf8").catch(missing);
  const entries: unknown = raw && JSON.parse(raw);
  if (entries !== undefined && !Array.isArray(entries))
    throw new Error("Invalid Code OSS extension list.");
  if (enabled) {
    if (!installed) await NodeFSP.mkdir(dir, { mode: 0o700 });
    await writeExtensionFile(
      NodePath.join(dir, "extension.js"),
      extensionScript,
    );
    await writeExtensionFile(
      NodePath.join(dir, "package.json"),
      JSON.stringify(extension),
    );
  }
  // With no index, Code OSS discovers installed extensions itself on first launch.
  if (entries) {
    const next = entries.filter((entry) => entry.relativeLocation !== id);
    if (enabled)
      next.push({
        identifier: { id },
        version: extension.version,
        location: { $mid: 1, path: dir, scheme: "file" },
        relativeLocation: id,
      });
    if (JSON.stringify(next) !== JSON.stringify(entries)) {
      await writeExtensionFile(index, JSON.stringify(next));
    }
  }
  if (!enabled) {
    for (const file of ["package.json", "extension.js"]) {
      await NodeFSP.rm(NodePath.join(dir, file), { force: true });
    }
    await NodeFSP.rmdir(dir).catch((error: NodeJS.ErrnoException) => {
      if (error.code !== "ENOTEMPTY") throw error;
    });
  }
}

export const codeServerMods: readonly LocalWebMod[] = [
  {
    id: "ask-selection",
    name: "Ask about selected code",
    description:
      "Copy selected code and its file name for chat from the context menu or Command Palette.",
    prepare: prepareAskSelection,
  },
  {
    id: "route-comments",
    name: "Route comments",
    description:
      "Turn a // @Claude or // @ChatGPT review note into a targeted edit you can inspect before applying.",
    prepare: prepareRouteComments,
  },
  ...codeServerDesignMods,
];
