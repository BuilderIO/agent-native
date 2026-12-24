// @effect-diagnostics nodeBuiltinImport:off -- Fingerprinted edition files carry the exact local change for removal.

import * as NodeCrypto from "node:crypto";
import * as NodeFSP from "node:fs/promises";
import * as NodePath from "node:path";

import { sourceModKey, type SourceModPackage } from "./SourceModPackage.ts";
import { patchMismatch, type ReviewedChange } from "./transaction.ts";
// Never substitute model output for a catalog payload in the trust check. A receipt
// belongs to one verified local build, and is only used for status and reversal.
export interface AdaptedMod {
  id: string;
  patch: string;
  draftPatch?: string;
  /** A grouped Undo reverses the whole install without touching existing draft edits. */
  combinedDraftPatch?: string;
  standalone?: string;
  version?: string;
  members?: AdaptedMod[];
}
export async function readAdapted(dir?: string): Promise<AdaptedMod[]> {
  if (!dir) return [];
  const text = await NodeFSP.readFile(
    NodePath.join(dir, "adapted.json"),
    "utf8",
  ).catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") return "[]";
    throw error;
  });
  return JSON.parse(text);
}
export async function writeAdapted(dir: string, mods: readonly AdaptedMod[]) {
  if (mods.length)
    await NodeFSP.writeFile(
      NodePath.join(dir, "adapted.json"),
      JSON.stringify(mods),
      {
        flag: "wx",
      },
    );
}
export async function carryAdapted(
  saved: readonly AdaptedMod[],
  repo: Index,
  tree: string,
  previous?: string,
): Promise<AdaptedMod[]> {
  if (!saved.length) return [];
  const kept: AdaptedMod[] = [];
  for (const mod of saved) {
    try {
      const removed = await applyTo(repo, tree, mod.patch, true).catch(
        patchMismatch,
      );
      if (removed) {
        if ((await applyTo(repo, removed, mod.patch)) === tree) kept.push(mod);
      } else if (previous) {
        const absent = await applyTo(repo, previous, mod.patch, true);
        const without = await mergeIndependent(repo, previous, tree, absent);
        if (without)
          kept.push({
            ...mod,
            patch: await repo.patch(without, tree),
            standalone: mod.standalone ?? mod.patch,
          });
      }
      // coercion-ok: Drop stale receipts so removing an overlapping edit never reverts user work.
    } catch {
      continue;
    }
  }
  return kept;
}
export function adaptedChange(
  saved: readonly AdaptedMod[],
  change: ReviewedChange,
  addition?: AdaptedMod,
) {
  const mods = saved.filter(
    (m) => !change.patches.some((item) => item.id === m.id),
  );
  if (addition) mods.push(...(addition.members ?? [addition]));
  const patches = change.patches.map((item) => {
    const receipt = saved.find((m) => m.id === item.id);
    if (receipt && change.operation === "update")
      throw new Error("This custom version needs a new adaptation.");
    const local = change.operation === "install" ? addition : receipt;
    return local ? { ...item, patch: local.patch } : item;
  });
  return { mods, change: { ...change, patches } };
}

type Index = {
  indexed(args: string[], input?: string): Promise<string>;
  tree(): Promise<string>;
  patch(from: string, to: string): Promise<string>;
};

async function applyTo(
  repo: Index,
  tree: string,
  patch: string,
  reverse = false,
  merge = false,
) {
  await repo.indexed(["read-tree", tree]);
  await repo.indexed(
    [
      "apply",
      "--cached",
      "--whitespace=nowarn",
      ...(merge ? ["--3way"] : []),
      ...(reverse ? ["--reverse"] : []),
      "-",
    ],
    patch,
  );
  return repo.tree();
}

// Lines `at` up to `end` of the original, replaced by `added`.
type Edit = { at: number; end: number; added: string };

function editsOf(diff: string) {
  const files = new Map<string, { plain: boolean; edits: Edit[] }>();
  for (const file of diff.split(/^(?=diff --git )/m)) {
    const [head = "", ...hunks] = file.split(/^(?=@@ -)/m);
    const edits: Edit[] = [];
    for (const hunk of hunks) {
      const [, start, count] = /^@@ -(\d+)(?:,(\d+))? /.exec(hunk) ?? [];
      let line = Number(start) - (count === "0" ? 0 : 1);
      let edit: Edit | undefined;
      for (const text of hunk.split(/^/m).slice(1)) {
        if (!/^[+-]/.test(text)) {
          edit = undefined;
          line++;
          continue;
        }
        if (!edit) edits.push((edit = { at: line, end: line, added: "" }));
        if (text.startsWith("+")) edit.added += text.slice(1);
        else edit.end = ++line;
      }
    }
    files.set(head.slice(0, head.indexOf("\n")), {
      // New, deleted, binary and unterminated files have no lines to compare.
      plain: !!hunks.length && !/^(?:\S+ (?:file )?mode |\\ )/m.test(file),
      edits,
    });
  }
  return files;
}

function rebuild(original: readonly string[], edits: readonly Edit[]) {
  let text = "";
  let line = 0;
  for (const edit of edits.toSorted((a, b) => a.at - b.at || a.end - b.end)) {
    for (; line < edit.at; line++) text += original[line] + "\n";
    text += edit.added;
    line = edit.end;
  }
  return text + original.slice(line).join("\n");
}

const overlaps = (a: Edit, b: Edit) => a.at < b.end && b.at < a.end;

// When lines repeat, such as a blank line, one insertion or deletion can be read at
// several positions with the same result. Read it `by` lines further down, or up.
function slide(edit: Edit, by: number, original: readonly string[]) {
  if (edit.added && edit.end > edit.at) return;
  const block = edit.added
    ? edit.added.split("\n").slice(0, -1)
    : original.slice(edit.at, edit.end);
  let { at, end } = edit;
  for (const step = Math.sign(by); by; by -= step) {
    // What follows the last newline is not a line.
    if (step > 0 && end >= original.length - 1) return;
    const passed = original[step > 0 ? end : at - 1];
    if (passed === undefined || passed !== block.at(step > 0 ? 0 : -1)) return;
    if (step > 0) block.push(block.shift() ?? "");
    else block.unshift(block.pop() ?? "");
    at += step;
    end += step;
  }
  return { at, end, added: edit.added && block.join("\n") + "\n" };
}

// Self-contained additions keep their meaning beside each other. Half a block,
// a list item without its comma or a name both sides declare does not.
function standAlone(blocks: readonly string[], before: string) {
  const names = new Set<string>();
  for (const block of blocks) {
    let open = "";
    for (const char of block.replace(/[^()[\]{}]/g, "")) {
      if ("([{".includes(char)) open += char;
      else if (open.at(-1) === "([{"[")]}".indexOf(char)])
        open = open.slice(0, -1);
      else return false;
    }
    if (
      open ||
      (before.trimEnd().endsWith(",") && !block.trimEnd().endsWith(","))
    )
      return false;
    const lines = block.split("\n").filter((line) => /\w/.test(line));
    const indent = Math.min(...lines.map((line) => line.search(/\S/)));
    const own = new Set(
      lines
        .filter((line) => line.search(/\S/) === indent)
        .map(
          (line) =>
            /^\s*((?:[\w$]+\s+)*["']?[\w.$-]+["']?)\s*[:=]/.exec(line)?.[1] ??
            line.trim(),
        ),
    );
    if (!own.size || [...own].some((name) => names.has(name))) return false;
    for (const name of own) names.add(name);
  }
  return true;
}

// Split what another edition inserted into the insertions of its installed mods.
// Anything left over is a person's own work, which never shares a position.
function installedRuns(text: string, known: readonly string[]) {
  const runs: string[] = [];
  for (let rest = text; rest; ) {
    const run = known.find((item) => item && rest.startsWith(item));
    if (!run) return;
    runs.push(run);
    rest = rest.slice(run.length);
  }
  return runs;
}

// Both changes to one file, or nothing if either replaces a line the other changed.
function joinFile(
  files: { original: string; current: string; target: string },
  existing: readonly Edit[],
  incoming: readonly Edit[],
  known: readonly string[],
) {
  const original = files.original.split("\n");
  const [theirs, ours] = [[...existing], [...incoming]];
  for (const [i, a] of theirs.entries())
    for (const [j, b] of ours.entries()) {
      if (!overlaps(a, b)) continue;
      const moved =
        slide(a, b.at - a.end, original) ?? slide(a, b.end - a.at, original);
      if (moved) theirs[i] = moved;
      else
        ours[j] =
          slide(b, a.at - b.end, original) ??
          slide(b, a.end - b.at, original) ??
          b;
    }
  if (
    theirs.some((a) => ours.some((b) => overlaps(a, b))) ||
    // Without either change, exactly the other one must remain.
    rebuild(original, theirs) !== files.current ||
    rebuild(original, ours) !== files.target
  )
    return;
  for (const [i, edit] of ours.entries()) {
    const at = theirs.findIndex(
      (near) =>
        near.at === edit.at && near.end === edit.end && near.at === near.end,
    );
    const near = theirs[at];
    if (!near) continue;
    const runs = installedRuns(near.added, known);
    const before = original.slice(0, edit.at).findLast((line) => line.trim());
    if (!runs || !standAlone([...runs, edit.added], before ?? "")) return;
    theirs.splice(at, 1);
    // A fixed order, so the same mods always give the same file.
    ours[i] = { ...edit, added: [...runs, edit.added].toSorted().join("") };
  }
  return rebuild(original, [...theirs, ...ours]);
}

// A packaged diff can have abbreviated or missing blob IDs. Materialize its
// preimage in our private index before asking Git for a three-way merge.
export async function mergeChange(
  repo: Index,
  base: string,
  current: string,
  target: string,
  installed: readonly string[] = [],
) {
  if (base === current) return target;
  if (base === target || target === current) return current;
  const delta = await repo.patch(base, target);
  try {
    return await applyTo(repo, current, delta, false, true);
  } catch (error) {
    patchMismatch(error);
    // Git refuses edits that merely touch. Rebuild those files line by line.
    const edits = async (to: string) =>
      editsOf(
        await repo.indexed([
          "diff",
          "--no-renames",
          "--no-ext-diff",
          "--no-textconv",
          "-U0",
          base,
          to,
        ]),
      );
    const existing = await edits(current);
    const incoming = await edits(target);
    const known = installed
      .flatMap((patch) => [...editsOf(patch).values()])
      .flatMap((file) => file.edits)
      .flatMap((edit) => (edit.at === edit.end ? [edit.added] : []))
      // The longest first, so one mod's block never hides another's.
      .toSorted((a, b) => b.length - a.length);
    await repo.indexed(["read-tree", current]);
    for (const [header, { plain, edits }] of incoming) {
      const path = /^diff --git a\/(.+) b\/\1$/.exec(header)?.[1];
      if (!path) throw error;
      const other = existing.get(header);
      if (!other) {
        await repo.indexed([
          "--literal-pathspecs",
          "restore",
          "--staged",
          "--source=" + target,
          "--",
          path,
        ]);
        continue;
      }
      const read = (tree: string) =>
        repo.indexed(["cat-file", "blob", `${tree}:${path}`]);
      const joined =
        plain &&
        other.plain &&
        joinFile(
          {
            original: await read(base),
            current: await read(current),
            target: await read(target),
          },
          other.edits,
          edits,
          known,
        );
      // Text that did not survive decoding must not be written back.
      if (!joined || joined.includes("\uFFFD")) throw error;
      const blob = await repo.indexed(["hash-object", "-w", "--stdin"], joined);
      const entry = await repo.indexed([
        "--literal-pathspecs",
        "ls-files",
        "--stage",
        "--",
        path,
      ]);
      await repo.indexed([
        "update-index",
        "--cacheinfo",
        `${entry.slice(0, 6)},${blob.trim()},${path}`,
      ]);
    }
    return repo.tree();
  }
}

// Removing the incoming change must recover the exact edits that preceded it.
export async function mergeIndependent(
  repo: Index,
  base: string,
  current: string,
  target: string,
) {
  const merged = await mergeChange(repo, base, current, target).catch(
    patchMismatch,
  );
  if (
    merged &&
    merged !== current &&
    (await mergeChange(repo, target, merged, base).catch(patchMismatch)) ===
      current
  )
    return merged;
}

async function onBase(
  repo: Index,
  base: string,
  current: string,
  patch: string,
  installed: readonly AdaptedMod[],
) {
  const direct = await applyTo(repo, current, patch).catch(patchMismatch);
  if (direct) return direct;
  return mergeChange(
    repo,
    base,
    current,
    await applyTo(repo, base, patch),
    // A receipt that carries a person's draft can't vouch for its lines.
    installed.flatMap((mod) =>
      mod.draftPatch ? [] : [mod.standalone ?? mod.patch],
    ),
  );
}

// Each receipt describes the difference between this edition with and without
// one mod. Rebase those differences whenever another mod changes their context.
export function adaptationId(target: SourceModPackage) {
  return (
    target.app +
    ":" +
    (target.app === "t3"
      ? sourceModKey(target)
      : NodeCrypto.hash("sha256", target.patch))
  );
}

export function createModComposer<App extends string>({
  reviewedBlock,
  conflict,
  extractPatchFiles,
}: {
  reviewedBlock: (kind: "no-change" | "deletion-prevented") => Error;
  conflict: (fields: {
    modId: string;
    message: string;
    cause: unknown;
  }) => Error;
  extractPatchFiles: (app: App, patch: string) => readonly string[] | undefined;
}) {
  async function composeEditorChange(
    repo: Index,
    base: string,
    saved: string,
    receipts: readonly AdaptedMod[],
    change: ReviewedChange,
    addition?: AdaptedMod,
  ) {
    if (change.operation === "undo") return adaptedChange(receipts, change);
    const mods = [...receipts];
    const patches: ReviewedChange["patches"][number][] = [];
    let before = saved;
    for (const item of change.patches) {
      change.signal.throwIfAborted();
      const { id, name } = item;
      const version = NodeCrypto.hash("sha256", item.patch);
      const old = mods.find((m) => m.id === id || m.version === version);
      const removing = change.operation === "remove";
      const updating = change.operation === "update";
      const source = item.replacement?.patch ?? item.patch;
      try {
        const without =
          removing || updating
            ? await applyTo(repo, before, old?.patch ?? item.patch, true)
            : before;
        const after = removing
          ? without
          : addition
            ? await applyTo(repo, before, addition.patch)
            : await onBase(repo, base, without, source, mods);
        const delta = await repo.patch(before, after);
        if (!delta) throw reviewedBlock("no-change");
        if (updating && /^deleted file mode /m.test(delta))
          throw reviewedBlock("deletion-prevented");
        for (const [index, mod] of mods.entries()) {
          if (
            mod === old ||
            !mod.patch
              .match(/^diff --git .+$/gm)
              ?.some((header) => delta.includes(header + "\n"))
          )
            continue;
          if (await applyTo(repo, after, mod.patch, true).catch(patchMismatch))
            continue;
          const absent = await applyTo(repo, before, mod.patch, true);
          let next = await mergeChange(repo, before, after, absent).catch(
            patchMismatch,
          );
          if (!next && addition && !addition.draftPatch && !mod.draftPatch) {
            const independent = updating
              ? await applyTo(repo, absent, old?.standalone ?? item.patch, true)
              : absent;
            next = await onBase(repo, base, independent, source, mods);
          }
          if (!next && removing && mod.standalone)
            next = await applyTo(repo, after, mod.standalone, true);
          if (!next || next === after)
            throw conflict({
              modId: id,
              message: "These changes cannot be separated safely.",
              cause: undefined,
            });
          mods[index] = {
            ...mod,
            patch: await repo.patch(next, after),
            standalone: mod.standalone ?? mod.patch,
          };
        }
        if (old) mods.splice(mods.indexOf(old), 1);
        if (!removing) {
          const patch =
            without === before ? delta : await repo.patch(without, after);
          if (addition?.members) mods.push(...addition.members);
          else
            mods.push({
              id,
              patch,
              ...(addition?.draftPatch
                ? { draftPatch: addition.draftPatch }
                : {}),
              ...(patch !== source ? { standalone: source } : {}),
              version: NodeCrypto.hash("sha256", source),
            });
        }
        patches.push({
          id,
          name,
          patch: removing ? await repo.patch(after, before) : delta,
        });
        before = after;
      } catch (cause) {
        patchMismatch(cause);
        throw conflict({
          modId: id,
          message: `${name} conflicts with existing changes.`,
          cause,
        });
      }
    }
    // An update is now an exact, reversible delta against the verified edition.
    return {
      mods,
      change: {
        ...change,
        operation:
          change.operation === "update"
            ? ("install" as const)
            : change.operation,
        patches,
      },
    };
  }

  async function adaptationFor(
    target: SourceModPackage<App>,
    patch: string,
    repo: {
      indexed(args: string[], input?: string): Promise<string>;
      tree(): Promise<string>;
      savedTree(): Promise<string>;
      patch(from: string, to: string): Promise<string>;
    },
    original: string,
    saved: string,
    receipts: readonly AdaptedMod[] = [],
    selected: readonly SourceModPackage<App>[] = [target],
    removals?: readonly string[],
  ): Promise<AdaptedMod> {
    const allowed = selected.flatMap(
      (mod) => extractPatchFiles(target.app, mod.patch) ?? [],
    );
    const files = extractPatchFiles(target.app, patch);
    if (
      !files?.length ||
      files.some((file) => !allowed.includes(file)) ||
      /^deleted file mode /m.test(patch)
    ) {
      throw new Error(
        "The suggestion changes files outside this mod or deletes a file. Try again.",
      );
    }
    const id = adaptationId(target);
    const base = await repo.savedTree();
    const members: AdaptedMod[] = [];
    if (selected.length > 1) {
      if (removals?.length !== selected.length)
        throw new Error("Missing mod changes.");
      const edited = await applyTo(repo, original, patch);
      for (const [i, mod] of selected.entries()) {
        const removal = removals[i];
        if (removal === undefined) throw new Error("Missing mod changes.");
        const without = await applyTo(repo, edited, removal, true);
        const remaining = await repo.patch(original, without);
        if (!remaining || (await applyTo(repo, without, removal)) !== edited)
          throw new Error("The mods cannot be separated.");
        await adaptationFor(
          target,
          remaining,
          repo,
          original,
          saved,
          receipts,
          [{ ...target, patch }],
        );
        members.push({
          id: adaptationId(mod),
          patch: removal,
          version: NodeCrypto.hash("sha256", mod.patch),
          standalone: mod.patch,
        });
      }
    }
    const addition = { id, patch, ...(members.length && { members }) };
    if (original === saved && saved === base) return addition;
    await repo.indexed(["read-tree", original]);
    await repo.indexed(
      ["apply", "--cached", "--whitespace=nowarn", "-"],
      patch,
    );
    const edited = await repo.tree();
    const draftFiles = new Set(
      original === saved
        ? []
        : (
            await repo.indexed([
              "diff",
              "--no-renames",
              "--name-only",
              "-z",
              saved,
              original,
            ])
          ).split("\0"),
    );
    // Compare from the user's snapshot to both the saved edition and the managed
    // base. A saved customization or installed mod needs protection even with a clean draft.
    for (const path of files) {
      const removed = async (to: string) => {
        const diff = await repo.indexed([
          "--literal-pathspecs",
          "diff",
          "--no-ext-diff",
          "--no-textconv",
          "--no-renames",
          "-U0",
          original,
          to,
          "--",
          path,
        ]);
        return Array.from(
          diff.matchAll(/^@@ -(\d+)(?:,(\d+))? \+/gm),
          ([, start, count]) => ({
            start: Number(start),
            end: Number(start) + Number(count ?? 1),
          }),
        ).filter((range) => range.end > range.start);
      };
      const edits = await removed(edited);
      if (!edits.length) continue;
      for (const reference of new Set([saved, base])) {
        if (reference === original) continue;
        const managed: { start: number; end: number }[] = [];
        if (reference === base && !draftFiles.has(path)) {
          for (const mod of receipts) {
            if (
              mod.draftPatch ||
              !extractPatchFiles(target.app, mod.patch)?.includes(path)
            )
              continue;
            const without = await applyTo(repo, saved, mod.patch, true);
            managed.push(...(await removed(without)));
          }
        }
        if (
          (await removed(reference)).some((user) =>
            edits.some(
              (edit) =>
                user.start < edit.end &&
                edit.start < user.end &&
                !managed.some(
                  (range) =>
                    range.start <= Math.max(user.start, edit.start) &&
                    range.end >= Math.min(user.end, edit.end),
                ),
            ),
          )
        )
          throw new Error(
            reference === saved
              ? "This suggestion would replace part of your draft. Try again and keep your changes."
              : "This suggestion would replace saved changes. Keep your changes and try again.",
          );
      }
    }
    if (!files.some((file) => draftFiles.has(file))) return addition;
    // Only bring along local work in the mod's own files. Never publish an unrelated
    // draft. Reversal in the live checkout removes only what the agent contributed.
    const changed = (
      await repo.indexed([
        "diff",
        "--no-renames",
        "--name-only",
        "-z",
        saved,
        edited,
      ])
    )
      .split("\0")
      .filter((path) => allowed.includes(path));
    if (!changed.length) throw new Error("No changes to install.");
    await repo.indexed(["read-tree", saved]);
    await repo.indexed([
      "--literal-pathspecs",
      "restore",
      "--staged",
      "--source=" + edited,
      "--",
      ...changed,
    ]);
    const combined = await repo.patch(saved, await repo.tree());
    if (!combined || /^deleted file mode /m.test(combined))
      throw new Error("Your draft conflicts with this change.");
    for (const member of members) member.draftPatch = member.patch;
    if (members[0]) members[0].combinedDraftPatch = patch;
    return { ...addition, patch: combined, draftPatch: patch };
  }

  return { composeEditorChange, adaptationFor };
}
