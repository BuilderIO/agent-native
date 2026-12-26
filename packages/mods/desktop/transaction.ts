import {
  changesBetween,
  doesOnly,
  preservesSyntax,
  unclearPlace,
} from "./place.ts";

// A failed git process alone is not evidence of a source conflict. In particular
// an index lock, permission error or full disk must never start an automatic edit.
export function patchMismatch(cause: unknown) {
  if (
    cause instanceof Error &&
    /patch does not apply|applied patch .* with conflicts|^U .+|already exists in (?:the )?index|does not exist in (?:the )?index|does not match index/im.test(
      cause.message,
    )
  )
    return undefined;
  throw cause;
}

export interface ReviewedState {
  pendingTree?: string | undefined;
  reviewedUndo?: readonly string[] | undefined;
}
export interface ReviewedChange {
  operation: "install" | "remove" | "update" | "undo";
  patches: readonly {
    id: string;
    name: string;
    patch: string;
    replacement?: { id: string; patch: string };
  }[];
  signal: AbortSignal;
  /** The patches were made from the saved source itself, so their places are certain. */
  exact?: boolean;
  /** The other installed mods' patches. Their edits are then not taken for a person's. */
  installed?: readonly string[];
  beforePublish?: () => void;
  combinedIds?: readonly string[];
}

interface Repo<E> {
  indexed(args: string[], input?: string): Promise<string>;
  tree(): Promise<string>;
  snapshot(): Promise<string>;
  savedTree(saved?: E): Promise<string>;
}

// The live pointer stays on the last verified build until the whole change commits.
// Only an exact interrupted tree can be cleaned automatically. Other drafts are user work.
export function createTransaction(errors: {
  blocked(
    kind:
      | "blocked-preview"
      | "operation-unavailable"
      | "stale-revision"
      | "deletion-prevented"
      | "no-change",
    options?: ErrorOptions,
  ): Error;
  conflict(fields: {
    modId: string;
    message: string;
    cause: unknown;
    /** The place isn't certain. An agent must not retry this on its own. */
    unclearPlace?: boolean;
  }): Error;
  changed(fields: { message: string; cause: unknown }): Error;
  failure(
    kind: "irreversible" | "draft-changed",
    message: string,
    options?: ErrorOptions,
  ): Error;
}) {
  return async function commitReviewed<
    E,
    S extends ReviewedState & {
      saved?: E | undefined;
      previous?: E | undefined;
      preview?: E | undefined;
    },
  >(
    state: S,
    repo: Repo<E> & {
      assertClean(saved?: E): Promise<string>;
      replace(before: string, after: string, state: S): Promise<void>;
      patch(from: string, to: string): Promise<string>;
    },
    change: ReviewedChange,
    ops: {
      build(tree: string, delta: string): Promise<E>;
      verify(edition: E | undefined): Promise<void>;
      publish(old: S, next: S): Promise<void>;
      retire(edition: E): Promise<void>;
      /** The unmodified source has no packaged stock build, so it needs an edition of its own. */
      stockless?: boolean;
    },
  ) {
    const { operation, patches, signal } = change;
    signal.throwIfAborted();
    if (state.preview) throw errors.blocked("blocked-preview");
    await ops.verify(state.saved);
    const base = await repo.savedTree();
    let current = state;
    if (current.pendingTree) {
      const snap = await repo.snapshot();
      const saved = await repo.savedTree(current.saved);
      if (snap === current.pendingTree) {
        await repo.replace(current.pendingTree, saved, current);
        const cleaned = { ...current, pendingTree: undefined };
        await ops.publish(current, cleaned);
        current = cleaned;
      } else if (snap === saved) {
        const cleaned = { ...current, pendingTree: undefined };
        await ops.publish(current, cleaned);
        current = cleaned;
      }
    }
    const before = await repo.assertClean(current.saved);
    let after: string;
    let changes = patches;
    const undo = operation === "undo";
    if (undo) {
      if (!current.reviewedUndo) throw errors.blocked("operation-unavailable");
      await ops.verify(current.previous);
      after = await repo.savedTree(current.previous);
    } else {
      const apply = (text: string, reverse: boolean) =>
        repo.indexed(
          [
            "apply",
            "--cached",
            "--whitespace=nowarn",
            ...(reverse ? ["--reverse"] : []),
            "-",
          ],
          text,
        );
      const removing = operation === "remove";
      if (operation === "update") {
        const old = patches[0];
        if (patches.length !== 1 || !old?.replacement)
          throw errors.blocked("stale-revision");
        // Build the delta from the two reviewed versions on stock, never from the
        // user's complete edition. No intermediate removal is written to disk.
        const version = async (patch: string) => {
          await repo.indexed(["read-tree", base]);
          await apply(patch, false);
          return repo.tree();
        };
        const from = await version(old.patch);
        const to = await version(old.replacement.patch);
        const patch = await repo.patch(from, to);
        if (/^deleted file mode /m.test(patch))
          throw errors.blocked("deletion-prevented");
        changes = [{ ...old, id: old.replacement.id, patch }];
        await repo.indexed(["read-tree", before]);
        try {
          await repo.indexed(
            ["apply", "--cached", "--reverse", "--check", "-"],
            old.patch,
          );
        } catch (cause) {
          throw errors.blocked("stale-revision", { cause });
        }
      } else {
        await repo.indexed(["read-tree", before]);
      }
      const steps: { id: string; name: string; from: string; to: string }[] =
        [];
      for (const { id, name, patch, replacement } of changes) {
        try {
          await apply(patch, removing);
          const to = await repo.tree();
          steps.push({ id, name, from: steps.at(-1)?.to ?? before, to });
          if (operation === "update" && replacement)
            await repo.indexed(
              ["apply", "--cached", "--reverse", "--check", "-"],
              replacement.patch,
            );
        } catch (cause) {
          if (operation === "install" || operation === "update")
            patchMismatch(cause);
          throw errors.conflict({
            modId: id,
            message:
              operation === "update"
                ? `${name} overlaps your saved changes. Your current version was kept. Review the changes before updating.`
                : `${name} conflicts with the other changes. Review the selection and try again.`,
            cause,
            ...((removing || operation === "update") && { unclearPlace: true }),
          });
        }
      }
      after = await repo.tree();
      // Reject ambiguous or order-dependent removals even if forward application succeeded.
      for (const { patch } of [...changes].reverse())
        await apply(patch, !removing);
      if ((await repo.tree()) !== before)
        throw errors.failure(
          "irreversible",
          "These mods cannot be safely reversed.",
        );
      if ((removing || operation === "update") && !change.exact) {
        // The original with the mods that are still in.
        const on = async (tree: string, patch = "") => {
          await repo.indexed(["read-tree", tree]);
          return apply(patch, false).then(() => repo.tree(), patchMismatch);
        };
        // The list can be older than the source. A mod that isn't in it explains nothing.
        const installed: string[] = [];
        for (const patch of change.installed ?? []) {
          await repo.indexed(["read-tree", before]);
          if (await apply(patch, true).then(() => true, patchMismatch))
            installed.push(patch);
        }
        for (const [i, { id, name, from, to }] of steps.entries()) {
          let others = base;
          for (const patch of [
            ...installed,
            ...patches.slice(i + 1).map((item) => item.patch),
          ])
            others = (await on(others, patch)) ?? others;
          const present = await on(others, patches[i]?.patch);
          const target = removing
            ? others
            : await on(others, patches[i]?.replacement?.patch);
          const certain =
            present &&
            target &&
            (await doesOnly(
              repo,
              from,
              to,
              await changesBetween(repo, present, target),
              [[from, present]],
            ));
          if (!certain)
            throw errors.conflict({
              modId: id,
              message: unclearPlace(name, removing ? "remove" : "update"),
              cause: undefined,
              unclearPlace: true,
            });
        }
      }
    }
    if (before === after) throw errors.blocked("no-change");
    const delta = await repo.patch(before, after);
    if (
      (operation === "remove" || operation === "update" || undo) &&
      !(await preservesSyntax(repo, before, after))
    )
      throw errors.conflict({
        modId: patches[0]?.id ?? "",
        message: "This change would leave invalid source. Nothing was changed.",
        cause: undefined,
        unclearPlace: true,
      });
    await repo.patch(base, after);
    const pending = { ...current, pendingTree: after };
    signal.throwIfAborted();
    await ops.publish(current, pending);
    let candidate: E | undefined;
    try {
      await repo.replace(before, after, pending);
      signal.throwIfAborted();
      if (!undo && (after !== base || ops.stockless)) {
        candidate = await ops.build(after, delta);
        await ops.verify(candidate);
      }
      const observed = await repo.snapshot();
      if (observed !== after) {
        // An agent edit can land in the draft while this build runs. Keep it when the
        // reviewed change is still fully present: commit the change and leave the newer
        // edit as the draft. Anything else is user work to review.
        await repo.indexed(["read-tree", observed]);
        await repo
          .indexed(["apply", "--cached", "--reverse", "--check", "-"], delta)
          .catch((cause) => {
            throw errors.failure(
              "draft-changed",
              "The draft changed during installation.",
              {
                cause,
              },
            );
          });
      }
      signal.throwIfAborted();
      change.beforePublish?.();
      await ops.publish(pending, {
        ...current,
        saved: undo ? current.previous : candidate,
        previous: undo ? undefined : current.saved,
        prior: undefined,
        reviewedUndo: undo
          ? undefined
          : (change.combinedIds ?? changes.map((p) => p.id)),
        pendingTree: undefined,
      });
    } catch (error) {
      if (candidate) await ops.retire(candidate).catch(() => undefined);
      const observed = await repo.snapshot();
      if (observed === after) await repo.replace(after, before, pending);
      await ops.publish(pending, { ...current, pendingTree: undefined });
      if (observed !== after && observed !== before)
        throw errors.changed({
          message:
            "Your draft changed during installation. It was left intact for review.",
          cause: error,
        });
      throw error;
    }
  };
}
