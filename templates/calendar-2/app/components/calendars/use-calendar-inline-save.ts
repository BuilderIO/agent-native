import type { CalendarEvent } from "@shared/types";
import { useEffect, useRef, useState } from "react";

import {
  saveCalendarInlineUpdate,
  type CalendarInlineUpdate,
  type CalendarInlineDecision,
} from "./calendar-inline-save";

type PendingInlineSave = {
  event: CalendarEvent;
  title: string;
  fields: CalendarInlineUpdate;
  settled?: boolean;
  settle: (answer: CalendarInlineDecision | "pending" | "discarded") => void;
};

export function useCalendarInlineSave(
  write: (
    event: CalendarEvent,
    fields: CalendarInlineUpdate,
    decision?: CalendarInlineDecision,
  ) => Promise<boolean>,
) {
  const [pending, setPendingState] = useState<PendingInlineSave | null>(null);
  const current = useRef<PendingInlineSave | null>(null);
  const [open, setOpenState] = useState(false);
  const [revision, setRevision] = useState(0);
  const setPending = (value: PendingInlineSave | null) => {
    current.current = value;
    setPendingState(value);
  };
  useEffect(
    () => () => {
      current.current?.settle("discarded");
      current.current = null;
    },
    [],
  );
  const commit = (event: CalendarEvent, fields: CalendarInlineUpdate) => {
    let stagedFields = fields;
    return saveCalendarInlineUpdate(event, fields, {
      write: (target, _fields, decision) =>
        write(target, stagedFields, decision),
      confirm: (target, update) =>
        new Promise((settle) => {
          const previous = current.current;
          previous?.settle("pending");
          if (previous?.settled && previous.event.id !== target.id)
            setRevision((value) => value + 1);
          const merged =
            previous?.event.id === target.id
              ? { ...previous.fields, ...update }
              : update;
          stagedFields = merged;
          setPending({
            event: target,
            title: merged.title ?? target.title,
            fields: merged,
            settle,
          });
          setOpenState(true);
        }),
    });
  };
  const setOpen = (value: boolean) => {
    setOpenState(value);
    if (!value && current.current) {
      current.current.settle("pending");
      setPending({ ...current.current, settled: true });
    }
  };
  const discard = () => {
    current.current?.settle("discarded");
    setPending(null);
    setOpenState(false);
    setRevision((value) => value + 1);
  };
  const save = (
    sendUpdates: CalendarInlineDecision["sendUpdates"],
    scope: CalendarInlineDecision["scope"] = "single",
  ) => {
    const value = current.current;
    if (!value) return;
    setPending(null);
    setOpenState(false);
    if (value.settled)
      void write(value.event, value.fields, { sendUpdates, scope });
    else value.settle({ sendUpdates, scope });
  };
  return { pending, open, revision, commit, setOpen, discard, save };
}
