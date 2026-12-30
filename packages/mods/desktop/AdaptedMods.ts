// @effect-diagnostics nodeBuiltinImport:off -- Fingerprinted edition files carry the exact local change for removal.

import * as NodeCrypto from "node:crypto";
import * as NodeFSP from "node:fs/promises";
import * as NodePath from "node:path";

import {
  changesBetween,
  doesOnly,
  madeFrom,
  separateLines,
  unclearPlace,
  type FileChange,
} from "./place.ts";
import { sourceModKey, type SourceModPackage } from "./SourceModPackage.ts";
import { patchMismatch, type ReviewedChange } from "./transaction.ts";
// Never substitute model output for a catalog payload in the trust check. A receipt
// belongs to one verified local build, and is only used for status and reversal.
export interface AdaptedMod {
  id: string;
  patch: string;
  draftPatch?: string;
  /** Reversing only the agent contribution leaves the person's earlier edits. */
  draftRemoval?: FileChange[];
  /** A grouped Undo reverses the whole install without touching existing draft edits. */
  combinedDraftPatch?: string;
  standalone?: string;
  /** The original contribution, before Keep adjusted the surrounding lines. */
  installedPatch?: string;
  version?: string;
  members?: AdaptedMod[];
  /** What taking it out changes, when it isn't in the source the way it was published. */
  removal?: FileChange[];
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
            installedPatch: mod.installedPatch ?? mod.patch,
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

// A packaged diff can have abbreviated or missing blob IDs. Materialize its
// preimage in our private index before asking Git for a three-way merge.
export async function mergeChange(
  repo: Index,
  base: string,
  current: string,
  target: string,
) {
  if (base === current) return target;
  if (base === target || target === current) return current;
  const delta = await repo.patch(base, target);
  try {
    return await applyTo(repo, current, delta, false, true);
  } catch (error) {
    patchMismatch(error);
    // Git groups even adjacent single-line replacements. Accept a zero-context
    // retry only if both sides retain exactly the same edits at the same offsets.
    const edits = async (from: string, to: string) =>
      (
        await repo.indexed([
          "diff",
          "--no-renames",
          "--no-ext-diff",
          "--no-textconv",
          "-U0",
          from,
          to,
        ])
      )
        .replace(/^index .*\n/gm, "")
        .replace(/^(@@ .*? @@).*$/gm, "$1");
    const incoming = await edits(base, target);
    await repo.indexed(["read-tree", current]);
    await repo.indexed(
      ["apply", "--cached", "--unidiff-zero", "--whitespace=nowarn", "-"],
      incoming,
    );
    const merged = await repo.tree();
    if (
      (await edits(current, merged)) !== incoming ||
      (await edits(target, merged)) !== (await edits(base, current))
    )
      throw error;
    return merged;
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

// Mods over each other only come out from the top, so go round until none is left.
async function withoutMods(
  repo: Index,
  tree: string,
  mods: readonly AdaptedMod[],
) {
  let left = [...mods];
  while (left.length) {
    const stuck: AdaptedMod[] = [];
    for (const mod of left.toReversed()) {
      let next: string | undefined;
      for (const patch of new Set([mod.patch, mod.standalone ?? mod.patch]))
        next ??= await applyTo(repo, tree, patch, true).catch(patchMismatch);
      if (next) tree = next;
      else stuck.unshift(mod);
    }
    if (stuck.length === left.length) return;
    left = stuck;
  }
  return tree;
}

async function onBase(
  repo: Index,
  base: string,
  current: string,
  patch: string,
) {
  const direct = await applyTo(repo, current, patch).catch(patchMismatch);
  if (direct) return direct;
  return mergeChange(repo, base, current, await applyTo(repo, base, patch));
}

// After a collision the earlier receipt describes how to take that mod out of
// the combination. Replay receipts that apply directly first (handling reordered
// or legacy receipt order), falling back to standalone patches on base.
// Only a byte-identical tree proves there are no other edits.
async function replayReceipts(
  repo: Index,
  base: string,
  mods: readonly AdaptedMod[],
) {
  if (mods.some((mod) => mod.draftPatch)) return;
  let tree = base;
  let left = [...mods];
  while (left.length) {
    let progressed = false;
    const stuck: AdaptedMod[] = [];
    for (const mod of left) {
      const next = await applyTo(
        repo,
        tree,
        mod.installedPatch ?? mod.patch,
      ).catch(patchMismatch);
      if (next) {
        tree = next;
        progressed = true;
      } else {
        stuck.push(mod);
      }
    }
    if (progressed) {
      left = stuck;
      continue;
    }
    let advanced: AdaptedMod | undefined;
    for (const mod of stuck) {
      if (!mod.standalone) continue;
      const next = await onBase(repo, base, tree, mod.standalone).catch(
        patchMismatch,
      );
      if (next) {
        tree = next;
        advanced = mod;
        break;
      }
    }
    if (!advanced) return;
    left = stuck.filter((mod) => mod !== advanced);
  }
  return tree;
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
    /** The place isn't certain. An agent must not retry this on its own. */
    unclearPlace?: boolean;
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
        const uncertain = () =>
          conflict({
            modId: id,
            message: unclearPlace(name, removing ? "remove" : "update"),
            cause: undefined,
            unclearPlace: true,
          });
        const publishedOf = (mod: AdaptedMod) => mod.standalone ?? mod.patch;
        // The original with these mods, added the way an install adds them.
        const published = async (list: string[]) => {
          let tree: string | undefined = base;
          for (const patch of list)
            tree &&= await onBase(repo, base, tree, patch).catch(patchMismatch);
          return tree;
        };
        // The build patch may include an earlier draft. Never subtract that
        // entire patch when constructing the replacement edition.
        const contribution = updating && old?.draftPatch;
        if (contribution && !old.draftRemoval && !addition) throw uncertain();
        const grouped =
          old &&
          mods.length > 1 &&
          mods.some((mod) => mod.standalone) &&
          !mods.some((mod) => mod.draftPatch);
        const replayed =
          (removing || updating) && grouped
            ? await replayReceipts(repo, base, mods).catch(patchMismatch)
            : undefined;
        let combined = replayed === before;
        const remove = async () => {
          // The inverse of an earlier contribution can strand part of a later
          // one. Start from the remaining mods and carry the personal delta over.
          if (removing && grouped) {
            if (!replayed) throw uncertain();
            const rest = mods.filter((mod) => mod !== old);
            const remaining = await replayReceipts(repo, base, rest).catch(
              patchMismatch,
            );
            if (!remaining || remaining === replayed) throw uncertain();
            // Shared deletions can leave a sibling's partial receipt able to apply
            // onto stock without its shared deletion. When the remaining mods have
            // a published combination, replay must match it.
            const expected = await published(rest.map(publishedOf));
            if (expected && remaining !== expected) throw uncertain();
            if (combined) return remaining;
            const kept = await mergeIndependent(
              repo,
              replayed,
              before,
              remaining,
            );
            if (
              !kept ||
              !(await doesOnly(
                repo,
                before,
                kept,
                await changesBetween(repo, replayed, remaining),
                replayed,
              ))
            )
              throw uncertain();
            combined = true;
            return kept;
          }
          const patch = contribution || (old?.patch ?? item.patch);
          const direct = await applyTo(repo, before, patch, true).catch(
            patchMismatch,
          );
          if (direct) return direct;
          if (
            removing &&
            !old?.draftPatch &&
            !old?.standalone &&
            mods.length <= 1
          ) {
            const installed = await applyTo(repo, base, item.patch).catch(
              patchMismatch,
            );
            if (installed) {
              const separated = await separateLines(
                repo,
                installed,
                before,
                base,
              );
              if (separated) {
                combined = true;
                return separated;
              }
              const result = await mergeIndependent(
                repo,
                installed,
                before,
                base,
              );
              if (result) return result;
            }
          }
          throw conflict({
            modId: id,
            message: `${name} conflicts with existing changes.`,
            cause: undefined,
          });
        };
        const without = removing || updating ? await remove() : before;
        const after = removing
          ? without
          : addition
            ? await applyTo(repo, before, addition.patch)
            : await onBase(repo, base, without, source);
        const delta = await repo.patch(before, after);
        if (!delta) throw reviewedBlock("no-change");
        if (updating && /^deleted file mode /m.test(delta))
          throw reviewedBlock("deletion-prevented");
        if (removing || updating) {
          const only = async (
            from: string,
            to: string,
            present: string[],
            target: string[],
            receipt?: AdaptedMod["removal"],
          ) => {
            const [one, two] = [
              await published(present),
              await published(target),
            ];
            // An agent combined these mods, so there is no published form of them all.
            if (!one || !two)
              return doesOnly(repo, from, to, receipt ?? [], clean);
            // Shared deletions can reverse cleanly but restore a line another mod
            // still deletes. Check the remaining mods before trusting a receipt.
            if (await doesOnly(repo, from, to, [], [[from, one]]))
              return doesOnly(repo, from, to, [], [[to, two]]);
            const changes = await changesBetween(repo, one, two);
            return (
              (await doesOnly(repo, from, to, changes)) ||
              (!!receipt && (await doesOnly(repo, from, to, receipt)))
            );
          };
          // When the original is left without the mods, only they changed a file.
          const stripped = await withoutMods(
            repo,
            before,
            old ? mods : [...mods, { id, patch: item.patch }],
          );
          const clean: [string, string][] = stripped ? [[stripped, base]] : [];
          const certain = async () => {
            // An agent's update was made for exactly this source, or its place isn't certain.
            if (addition && !(await madeFrom(repo, before, addition.patch)))
              return false;
            if (contribution) {
              // An older receipt needs a replacement approved against this exact draft.
              if (!old.draftRemoval) return !!addition;
              if (!(await doesOnly(repo, before, without, old.draftRemoval)))
                return false;
              if (addition) return true; // Approved against this exact draft.
              const replacement = await applyTo(repo, base, source);
              return doesOnly(
                repo,
                without,
                after,
                await changesBetween(repo, base, replacement),
              );
            }
            const others = mods.filter((mod) => mod !== old).map(publishedOf);
            const all = old ? mods.map(publishedOf) : [...others, item.patch];
            const whole = updating && !addition;
            if (whole && (await only(before, after, all, [...others, source])))
              return true;
            // Older receipts lack removal context. Compare the full-index diff
            // including the original and resulting blob IDs for every touched
            // file. Desktop still checks any live draft reversal separately.
            if (
              removing &&
              (old?.draftPatch || old?.standalone) &&
              !old.removal &&
              old.patch === (await repo.patch(without, before))
            )
              return true;
            const out = await only(before, without, all, others, old?.removal);
            if (!out || !whole) return out;
            return only(without, after, others, [...others, source]);
          };
          if (!combined && !(await certain())) {
            if (
              !removing ||
              old?.draftPatch ||
              old?.standalone ||
              mods.length > 1
            )
              throw uncertain();
            const installed = await applyTo(repo, base, item.patch).catch(
              patchMismatch,
            );
            if (
              !installed ||
              (await separateLines(repo, installed, before, base)) !== without
            )
              throw uncertain();
          }
        }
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
            next = await onBase(repo, base, independent, source);
          }
          if (!next && removing && mod.standalone)
            next = await applyTo(repo, after, mod.standalone, true);
          if (!next || next === after)
            throw conflict({
              modId: id,
              message: "These changes cannot be separated safely.",
              cause: undefined,
              ...((removing || updating) && { unclearPlace: true }),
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
          if (addition?.members)
            for (const mod of addition.members) {
              const absent = await applyTo(repo, after, mod.patch, true);
              const removal = await changesBetween(repo, after, absent);
              mods.push({
                ...mod,
                removal,
                ...(mod.draftPatch ? { draftRemoval: removal } : {}),
              });
            }
          else
            mods.push({
              id,
              patch,
              ...(addition?.draftPatch
                ? {
                    draftPatch: addition.draftPatch,
                    draftRemoval: await changesBetween(
                      repo,
                      after,
                      await applyTo(repo, after, addition.draftPatch, true),
                    ),
                  }
                : {}),
              ...(patch !== source
                ? {
                    standalone: source,
                    removal: await changesBetween(repo, after, without),
                  }
                : {}),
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
        exact: true,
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
