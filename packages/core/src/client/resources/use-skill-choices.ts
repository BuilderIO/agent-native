import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  NO_SKILL_CHOICES,
  skillChoiceKey,
  type SkillChoiceCounts,
  type SkillChoices,
  type SkillMark,
  type SkillSource,
  type SkillSwitch,
} from "../../resources/skill-choice-rules.js";
import { useActionMutation, useActionQuery } from "../use-action.js";
import { useSession } from "../use-session.js";

export {
  isSkillOn,
  skillChoiceKey,
  skillMarkFor,
  SKILL_MARKS,
  type SkillChoiceCount,
  type SkillChoiceCounts,
  type SkillChoices,
  type SkillMark,
  type SkillSource,
  type SkillSwitch,
} from "../../resources/skill-choice-rules.js";

type SkillChoicesAnswer = SkillChoices & {
  canMark: boolean;
  uses?: Record<string, number>;
};

export interface SkillChoicesState {
  uses?: Record<string, number> | undefined;
  /** The viewer's switches and the organization's marks, changes included. */
  choices: SkillChoices;
  /** Whether the viewer is an organization admin who can mark skills. */
  canMark: boolean;
  /** Until the server answers, switches can't save. */
  isLoaded: boolean;
  isError: boolean;
  /** For admins: how many people chose each way. Null until it loads. */
  counts: SkillChoiceCounts | null;
  /** For admins: fetch the counts again, as before asking about Required. */
  refreshCounts: () => void;
  /**
   * Whether the counts `refreshCounts` asked for are in: "checking" until
   * they arrive, "failed" if they couldn't be read.
   */
  countsCheck: "checking" | "done" | "failed";
  /** Rejects when the server refused; the switch goes back. */
  setSwitch: (source: SkillSource, path: string, on: boolean) => Promise<void>;
  /** Rejects when the server refused; the mark goes back. */
  setMark: (
    source: Exclude<SkillSource, "personal">,
    path: string,
    mark: SkillMark,
  ) => Promise<void>;
}

/**
 * Each person's skill switches and the organization's marks, for Settings.
 * A change shows at once and stays until the saved answer comes back.
 */
export function useSkillChoices(
  options: { enabled?: boolean } = {},
): SkillChoicesState {
  const { status } = useSession();
  const enabled = (options.enabled ?? true) && status === "authenticated";
  const query = useActionQuery<SkillChoicesAnswer>(
    "get-skill-choices" as never,
    undefined,
    { enabled },
  );
  const canMark = query.data?.canMark === true;
  const countsQuery = useActionQuery<SkillChoiceCounts>(
    "get-skill-choice-counts" as never,
    undefined,
    { enabled: enabled && canMark },
  );
  const saveSwitch = useActionMutation<
    SkillSwitch,
    { source: SkillSource; path: string; on: boolean }
  >("set-skill-switch" as never);
  const saveMark = useActionMutation<
    unknown,
    { source: SkillSource; path: string; mark: SkillMark }
  >("set-skill-mark" as never);
  const { refetch } = query;
  const { refetch: refetchCounts } = countsQuery;
  const { mutateAsync: saveSwitchAsync } = saveSwitch;
  const { mutateAsync: saveMarkAsync } = saveMark;

  const [pendingSwitches, setPendingSwitches] = useState<
    Record<string, SkillSwitch>
  >({});
  const [pendingMarks, setPendingMarks] = useState<Record<string, SkillMark>>(
    {},
  );
  // Only the latest change to a skill's switch, or to its mark, clears that
  // pending value.
  const latest = useRef(new Map<string, number>());
  const nextChange = useRef(0);
  // Saves to one switch or mark go one at a time, so the last change made is
  // the one stored.
  const saving = useRef(new Map<string, Promise<unknown>>());
  // A saved value whose fresh read failed stays shown until a read succeeds.
  const unconfirmed = useRef(new Map<string, () => void>());
  const { dataUpdatedAt } = query;
  useEffect(() => {
    for (const clear of unconfirmed.current.values()) clear();
    unconfirmed.current.clear();
  }, [dataUpdatedAt]);

  const settle = useCallback(
    async <T>(
      kind: "switch" | "mark",
      key: string,
      setPending: (
        update: (current: Record<string, T>) => Record<string, T>,
      ) => void,
      value: T,
      save: () => Promise<unknown>,
    ) => {
      const change = ++nextChange.current;
      const track = `${kind}:${key}`;
      latest.current.set(track, change);
      setPending((current) => ({ ...current, [key]: value }));
      const clear = () => {
        if (latest.current.get(track) !== change) return;
        latest.current.delete(track);
        setPending((current) => {
          const next = { ...current };
          delete next[key];
          return next;
        });
      };
      const previous = saving.current.get(track);
      const saved = previous
        ? previous.catch(() => undefined).then(save)
        : save();
      saving.current.set(track, saved);
      let read = true;
      try {
        await saved;
        // An admin's own switch moves the counts too.
        const [answer] = await Promise.all([
          refetch(),
          canMark ? refetchCounts() : null,
        ]);
        read = !answer.isError;
      } catch (error) {
        // A refused save can mean the choices changed under it, such as an
        // admin just making the skill Required, so read them again before
        // the change goes back.
        await refetch();
        throw error;
      } finally {
        if (saving.current.get(track) === saved) saving.current.delete(track);
        if (read) clear();
        else unconfirmed.current.set(track, clear);
      }
    },
    [canMark, refetch, refetchCounts],
  );

  const setSwitch = useCallback(
    (source: SkillSource, path: string, on: boolean) =>
      settle(
        "switch",
        skillChoiceKey(source, path),
        setPendingSwitches,
        { on, at: Date.now() },
        () => saveSwitchAsync({ source, path, on }),
      ),
    [saveSwitchAsync, settle],
  );

  const setMark = useCallback(
    (source: Exclude<SkillSource, "personal">, path: string, mark: SkillMark) =>
      settle("mark", skillChoiceKey(source, path), setPendingMarks, mark, () =>
        saveMarkAsync({ source, path, mark }),
      ),
    [saveMarkAsync, settle],
  );

  // Counts read before an admin asked again may be out of date.
  const [countsAskedAt, setCountsAskedAt] = useState<number | null>(null);
  const refreshCounts = useCallback(() => {
    if (!canMark) return;
    setCountsAskedAt(Date.now());
    void refetchCounts();
  }, [canMark, refetchCounts]);
  const countsCheck =
    countsAskedAt === null || countsQuery.dataUpdatedAt > countsAskedAt
      ? "done"
      : countsQuery.errorUpdatedAt > countsAskedAt
        ? "failed"
        : "checking";

  const data = query.data;
  const choices = useMemo<SkillChoices>(() => {
    if (!data) return NO_SKILL_CHOICES;
    const marks: Record<string, SkillMark> = { ...data.marks };
    for (const [key, mark] of Object.entries(pendingMarks)) {
      if (mark === "recommended") delete marks[key];
      else marks[key] = mark;
    }
    return { switches: { ...data.switches, ...pendingSwitches }, marks };
  }, [data, pendingMarks, pendingSwitches]);

  return {
    choices,
    uses: data?.uses,
    canMark,
    isLoaded: data !== undefined,
    isError: query.isError,
    counts: countsQuery.data ?? null,
    refreshCounts,
    countsCheck,
    setSwitch,
    setMark,
  };
}
