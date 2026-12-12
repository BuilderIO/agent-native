import { generateTabId } from "@agent-native/core/client/agent-chat";
import {
  actionErrorMessage,
  useActionMutation,
} from "@agent-native/core/client/hooks";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import type { InteractRect } from "@shared/interact-capture";
import {
  formatInteractPinsForAgent,
  INTERACT_MARK_STYLE,
  INTERACT_PIN_CLEAR,
  INTERACT_PIN_FOCUS,
  INTERACT_PIN_RECTS,
  INTERACT_PIN_STYLE,
  INTERACT_PIN_TEXT,
  INTERACT_PIN_TEXT_RESULT,
  interactPinHasEdits,
  interactPinIsEmpty,
  nextInteractPinId,
  parseInteractMarkStyle,
  parseInteractPinRects,
  withInteractPinStyle,
  withInteractPinText,
  type InteractMarkStyle,
  type InteractPin,
  type InteractPinStyleProperty,
} from "@shared/interact-pins";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { sendToDesignAgentChatAndConfirm } from "@/lib/agent-chat";

import {
  interactFrameForMessage,
  interactFrameForScreen,
  postToInteractFrame,
  screenIdForInteractFrame,
} from "../interact-capture-frames";
import { frameRectToWindow, type InteractPick } from "./use-interact-capture";

type Translate = (key: string, values?: Record<string, unknown>) => string;

export interface InteractBatchScreen {
  id: string;
  name: string;
  runningApp: boolean;
}

export interface InteractBatch {
  pins: readonly InteractPin[];
  pinRects: Readonly<Record<string, InteractRect>>;
  markStyle: InteractMarkStyle | null;
  activePin: InteractPin | null;
  setStyle: (property: InteractPinStyleProperty, value: string) => void;
  editText: () => void;
  setNote: (note: string) => void;
  remove: (pinId: string) => void;
  focus: (pinId: string) => void;
  saveCount: number;
  canSave: boolean;
  save: () => void;
  send: () => void;
  busy: boolean;
}

function samePin(pin: InteractPin, pick: InteractPick | null): boolean {
  return (
    pick !== null &&
    pin.screenId === pick.fileId &&
    pin.layerId === pick.activeLayerId
  );
}

export function useInteractBatch({
  t,
  designId,
  designTitle,
  interactActive,
  activeScreenId,
  pick,
  screens,
  startSelect,
}: {
  t: Translate;
  designId: string | undefined;
  designTitle: string | undefined;
  interactActive: boolean;
  activeScreenId: string | null;
  pick: InteractPick | null;
  screens: readonly InteractBatchScreen[];
  startSelect: () => void;
}): InteractBatch {
  const [pins, setPins] = useState<InteractPin[]>([]);
  const pinsRef = useRef(pins);
  pinsRef.current = pins;
  const [frameRects, setFrameRects] = useState<
    Record<string, InteractRect | null>
  >({});
  const [markStyle, setMarkStyle] = useState<InteractMarkStyle | null>(null);
  const [busy, setBusy] = useState(false);
  const pickRef = useRef(pick);
  pickRef.current = pick;
  const pendingFocusRef = useRef<InteractPin | null>(null);
  const applyEdit = useActionMutation("apply-visual-edit");
  const applyEditRef = useRef(applyEdit.mutateAsync);
  applyEditRef.current = applyEdit.mutateAsync;

  const activePin = useMemo(
    () => pins.find((pin) => samePin(pin, pick)) ?? null,
    [pick, pins],
  );

  const updatePin = useCallback((update: (pin: InteractPin) => InteractPin) => {
    const current = pickRef.current;
    if (!current) return;
    const label =
      current.steps.find((step) => step.layerId === current.activeLayerId)
        ?.label ?? current.activeLayerId;
    setPins((list) => {
      const index = list.findIndex((pin) => samePin(pin, current));
      const existing = index >= 0 ? list[index] : undefined;
      const base: InteractPin = existing ?? {
        id: nextInteractPinId(list),
        screenId: current.fileId,
        layerId: current.activeLayerId,
        label,
        selector: current.selector,
        styles: {},
      };
      const next = update(base);
      if (interactPinIsEmpty(next)) {
        return index >= 0 ? list.filter((_, at) => at !== index) : list;
      }
      if (index >= 0) return list.map((pin, at) => (at === index ? next : pin));
      return [...list, next];
    });
  }, []);

  const setStyle = useCallback(
    (property: InteractPinStyleProperty, value: string) => {
      const current = pickRef.current;
      if (!current) return;
      const from = markStyle?.styles[property] ?? "";
      const pin =
        pinsRef.current.find((entry) => samePin(entry, current)) ?? null;
      const pinId = pin?.id ?? nextInteractPinId(pinsRef.current);
      updatePin((base) =>
        withInteractPinStyle({ ...base, id: pinId }, property, from, value),
      );
      const frame = interactFrameForScreen(current.fileId);
      if (frame) {
        postToInteractFrame(frame, {
          type: INTERACT_PIN_STYLE,
          pin: pinId,
          selector: current.selector,
          styles: { [property]: value },
        });
      }
    },
    [markStyle, updatePin],
  );

  const editText = useCallback(() => {
    const current = pickRef.current;
    if (!current || markStyle?.text == null) return;
    const pin =
      pinsRef.current.find((entry) => samePin(entry, current)) ?? null;
    const frame = interactFrameForScreen(current.fileId);
    if (!frame) return;
    postToInteractFrame(frame, {
      type: INTERACT_PIN_TEXT,
      pin: pin?.id ?? nextInteractPinId(pinsRef.current),
      selector: current.selector,
    });
  }, [markStyle]);

  const setNote = useCallback(
    (note: string) => {
      updatePin((base) => ({ ...base, note: note.trim() }));
    },
    [updatePin],
  );

  const clearFrames = useCallback((ids?: readonly string[]) => {
    const byScreen = new Map<string, string[]>();
    for (const pin of pinsRef.current) {
      if (ids && !ids.includes(pin.id)) continue;
      byScreen.set(pin.screenId, [
        ...(byScreen.get(pin.screenId) ?? []),
        pin.id,
      ]);
    }
    byScreen.forEach((pinIds, screenId) => {
      const frame = interactFrameForScreen(screenId);
      if (frame) {
        postToInteractFrame(frame, { type: INTERACT_PIN_CLEAR, pins: pinIds });
      }
    });
  }, []);

  const remove = useCallback(
    (pinId: string) => {
      clearFrames([pinId]);
      setPins((list) => list.filter((pin) => pin.id !== pinId));
    },
    [clearFrames],
  );

  const focus = useCallback(
    (pinId: string) => {
      const pin = pinsRef.current.find((entry) => entry.id === pinId);
      if (!pin) return;
      startSelect();
      const frame = interactFrameForScreen(pin.screenId);
      if (!frame) {
        pendingFocusRef.current = pin;
        return;
      }
      postToInteractFrame(frame, {
        type: INTERACT_PIN_FOCUS,
        pin: pin.id,
        selector: pin.selector,
      });
    },
    [startSelect],
  );

  useEffect(() => {
    if (!interactActive) return;
    const onMessage = (event: MessageEvent) => {
      const data = event.data as Record<string, unknown> | null;
      if (!data || typeof data.type !== "string") return;
      if (
        data.type !== INTERACT_MARK_STYLE &&
        data.type !== INTERACT_PIN_RECTS &&
        data.type !== INTERACT_PIN_TEXT_RESULT
      ) {
        return;
      }
      const frame = interactFrameForMessage(event);
      if (!frame) return;
      const screenId = screenIdForInteractFrame(frame);
      if (data.type === INTERACT_MARK_STYLE) {
        if (screenId !== pickRef.current?.fileId && pickRef.current) return;
        setMarkStyle(parseInteractMarkStyle(data));
        return;
      }
      if (data.type === INTERACT_PIN_RECTS) {
        const rects = parseInteractPinRects(data.rects);
        if (!rects) return;
        setFrameRects((current) => {
          const next = { ...current };
          for (const pin of pinsRef.current) {
            if (pin.screenId === screenId && pin.id in rects) {
              next[pin.id] = rects[pin.id] ?? null;
            }
          }
          return next;
        });
        return;
      }
      const pinId = typeof data.pin === "string" ? data.pin : null;
      const text = typeof data.text === "string" ? data.text : null;
      if (!pinId || text === null) return;
      const from = markStyle?.text ?? "";
      updatePin((base) =>
        withInteractPinText({ ...base, id: pinId }, from, text),
      );
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [interactActive, markStyle, updatePin]);

  useEffect(() => {
    if (!pick) setMarkStyle(null);
  }, [pick]);

  useEffect(() => {
    const pending = pendingFocusRef.current;
    if (!pending || pending.screenId !== activeScreenId) return;
    const frame = interactFrameForScreen(pending.screenId);
    if (!frame) return;
    pendingFocusRef.current = null;
    postToInteractFrame(frame, {
      type: INTERACT_PIN_FOCUS,
      pin: pending.id,
      selector: pending.selector,
    });
  }, [activeScreenId]);

  useEffect(() => {
    if (interactActive) return;
    setPins([]);
    setFrameRects({});
  }, [interactActive]);

  const pinRects = useMemo(() => {
    const out: Record<string, InteractRect> = {};
    for (const pin of pins) {
      if (pin.screenId !== activeScreenId) continue;
      const rect = frameRects[pin.id];
      const frame = interactFrameForScreen(pin.screenId);
      if (rect && frame) out[pin.id] = frameRectToWindow(frame, rect);
    }
    return out;
  }, [activeScreenId, frameRects, pins]);

  const screenNames = useMemo(
    () => new Map(screens.map((screen) => [screen.id, screen.name])),
    [screens],
  );
  const runningAppScreens = useMemo(
    () =>
      new Set(
        screens
          .filter((screen) => screen.runningApp)
          .map((screen) => screen.id),
      ),
    [screens],
  );
  const savable = pins.filter(interactPinHasEdits);

  const finish = useCallback(
    (ids: readonly string[]) => {
      clearFrames(ids);
      setPins((list) => list.filter((pin) => !ids.includes(pin.id)));
    },
    [clearFrames],
  );

  const sendToAgent = useCallback(
    (batch: readonly InteractPin[], instruction: string) => {
      const submitMessageId = `interact-batch-${globalThis.crypto.randomUUID()}`;
      return sendToDesignAgentChatAndConfirm(
        {
          message: instruction,
          context: [
            `The user batched ${batch.length} changes in the Design editor's Interact mode, in design id "${designId ?? ""}" (title: "${designTitle ?? ""}"). Each number matches a pin on the page.`,
            formatInteractPinsForAgent(batch, screenNames),
          ].join("\n\n"),
          submit: true,
          newTab: true,
          openSidebar: false,
          tabId: generateTabId(),
        },
        { submitMessageId },
      );
    },
    [designId, designTitle, screenNames],
  );

  const send = useCallback(() => {
    const batch = pinsRef.current;
    if (batch.length === 0 || busy) return;
    setBusy(true);
    void sendToAgent(
      batch,
      t("designEditor.interactBatch.sendMessage", { count: batch.length }),
    )
      .then(({ delivered }) => {
        if (!delivered) {
          toast.add({
            type: "error",
            title: t("designEditor.interactBatch.sendFailed"),
          });
          return;
        }
        finish(batch.map((pin) => pin.id));
      })
      .finally(() => setBusy(false));
  }, [busy, finish, sendToAgent, t]);

  const save = useCallback(() => {
    const batch = pinsRef.current.filter(interactPinHasEdits);
    if (batch.length === 0 || busy || !designId) return;
    setBusy(true);
    const inline = batch.filter((pin) => !runningAppScreens.has(pin.screenId));
    const inCode = batch.filter((pin) => runningAppScreens.has(pin.screenId));
    const byScreen = new Map<string, InteractPin[]>();
    for (const pin of inline) {
      byScreen.set(pin.screenId, [...(byScreen.get(pin.screenId) ?? []), pin]);
    }
    const writes = [...byScreen].map(([screenId, screenPins]) =>
      applyEditRef
        .current({
          source: { kind: "design-file", designId, fileId: screenId },
          intent: screenPins.flatMap((pin) => [
            ...Object.entries(pin.styles).map(([property, change]) => ({
              kind: "style" as const,
              target: { nodeId: pin.layerId },
              property,
              value: change.to,
            })),
            ...(pin.text
              ? [
                  {
                    kind: "textContent" as const,
                    target: { nodeId: pin.layerId },
                    value: pin.text.to,
                  },
                ]
              : []),
          ]),
        })
        .then(() => screenPins.map((pin) => pin.id)),
    );
    const handoff =
      inCode.length > 0
        ? sendToAgent(
            inCode,
            t("designEditor.interactBatch.saveMessage", {
              count: inCode.length,
            }),
          ).then(({ delivered }) => {
            if (!delivered) throw new Error("not-delivered");
            return inCode.map((pin) => pin.id);
          })
        : null;
    void Promise.allSettled([...writes, ...(handoff ? [handoff] : [])])
      .then((results) => {
        const done = results.flatMap((result) =>
          result.status === "fulfilled" ? result.value : [],
        );
        finish(done);
        const failed = results.find(
          (result): result is PromiseRejectedResult =>
            result.status === "rejected",
        );
        if (failed) {
          toast.add({
            type: "error",
            title:
              actionErrorMessage(failed.reason) ??
              t("designEditor.interactBatch.saveFailed"),
          });
          return;
        }
        toast.add({
          type: "success",
          title: t("designEditor.interactBatch.saved", { count: done.length }),
        });
      })
      .finally(() => setBusy(false));
  }, [busy, designId, finish, runningAppScreens, sendToAgent, t]);

  return {
    pins,
    pinRects,
    markStyle,
    activePin,
    setStyle,
    editText,
    setNote,
    remove,
    focus,
    saveCount: savable.length,
    canSave: savable.length > 0 && Boolean(designId),
    save,
    send,
    busy,
  };
}
