import { useT } from "@agent-native/core/client/i18n";
import { memo, useLayoutEffect, useRef, useState } from "react";

import { type InboxSenderLabelModel } from "./inbox-sender-label";

let measuringContext: CanvasRenderingContext2D | null | undefined;
let measuringFont: string | null = null;
let sharedResizeObserver: ResizeObserver | null = null;
let sharedResizeObserverCtor: typeof ResizeObserver | null = null;
const resizeListeners = new WeakMap<Element, Set<() => void>>();

function observeSharedResize(
  element: Element,
  listener: () => void,
): (() => void) | undefined {
  if (typeof ResizeObserver === "undefined") return undefined;
  if (!sharedResizeObserver || sharedResizeObserverCtor !== ResizeObserver) {
    sharedResizeObserverCtor = ResizeObserver;
    sharedResizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const listeners = resizeListeners.get(entry.target);
        if (!listeners) continue;
        for (const callback of listeners) callback();
      }
    });
  }
  const observer = sharedResizeObserver;
  let listeners = resizeListeners.get(element);
  if (!listeners) {
    listeners = new Set();
    resizeListeners.set(element, listeners);
    observer.observe(element);
  }
  listeners.add(listener);
  return () => {
    const active = resizeListeners.get(element);
    if (!active) return;
    active.delete(listener);
    if (active.size === 0) {
      resizeListeners.delete(element);
      observer.unobserve(element);
    }
  };
}

function measureTextWidth(font: string, text: string) {
  measuringContext ??= document.createElement("canvas").getContext("2d");
  if (!measuringContext) return 0;
  if (measuringFont !== font) {
    measuringContext.font = font;
    measuringFont = font;
  }
  return measuringContext.measureText(text).width;
}

function stringArraysEqual(
  left: readonly string[],
  right: readonly string[],
): boolean {
  if (left === right) return true;
  if (left.length !== right.length) return false;
  for (let index = 0; index < left.length; index += 1) {
    if (left[index] !== right[index]) return false;
  }
  return true;
}

type InboxSenderNamesProps = {
  model: InboxSenderLabelModel;
  compactDraft?: boolean;
};

function areInboxSenderNamesPropsEqual(
  prev: InboxSenderNamesProps,
  next: InboxSenderNamesProps,
): boolean {
  return (
    prev.compactDraft === next.compactDraft &&
    (prev.model === next.model ||
      (prev.model.draft === next.model.draft &&
        prev.model.autoDraft === next.model.autoDraft &&
        stringArraysEqual(prev.model.names, next.model.names) &&
        stringArraysEqual(
          prev.model.draftRecipients,
          next.model.draftRecipients,
        )))
  );
}

/**
 * Fit middle participants into an explicit budget. Inbox rows prefer the
 * most recent participants at the end; other callers can retain start order.
 */
export function senderMiddlesThatFit({
  names,
  available,
  widthOf,
  fromEnd = false,
}: {
  names: readonly string[];
  available: number;
  widthOf: (text: string) => number;
  fromEnd?: boolean;
}): string[] {
  const middles = names.slice(1, -1);
  if (fromEnd) middles.reverse();
  const visible: string[] = [];
  let measured = 0;
  for (const name of middles) {
    measured += widthOf(`${name}, `);
    if (measured > available) break;
    visible.push(name);
  }
  return fromEnd ? visible.reverse() : visible;
}

interface SenderLayoutState {
  namesKey: string;
  crowded: boolean;
  visibleMiddles: string[];
}

const EMPTY_LAYOUT: SenderLayoutState = {
  namesKey: "",
  crowded: false,
  visibleMiddles: [],
};

function InboxSenderNamesImpl({ model, compactDraft }: InboxSenderNamesProps) {
  const t = useT();
  const ref = useRef<HTMLSpanElement>(null);
  const [layout, setLayout] = useState<SenderLayoutState>(EMPTY_LAYOUT);
  const names = model.draft ? model.draftRecipients : model.names;
  const namesRef = useRef(names);
  namesRef.current = names;
  const namesKey = names.join("\u0000");
  const full = names.join(", ");
  const draftPrefix = model.draft
    ? t("mail.compose.to").toLocaleLowerCase() + " "
    : null;
  const collapsed =
    layout.namesKey === namesKey &&
    layout.crowded &&
    !model.draft &&
    names.length > 2;
  const visibleMiddles = collapsed ? layout.visibleMiddles : [];

  useLayoutEffect(() => {
    const element = ref.current;
    const group = element?.parentElement;
    const currentNames = namesRef.current;
    if (!element || !group || model.draft || currentNames.length < 3) {
      setLayout((current) =>
        current.crowded || current.visibleMiddles.length > 0
          ? EMPTY_LAYOUT
          : current,
      );
      return;
    }
    const currentFull = currentNames.join(", ");
    const measure = () => {
      const groupStyle = getComputedStyle(group);
      const elementStyle = getComputedStyle(element);
      const font = `${elementStyle.fontWeight} ${elementStyle.fontSize} ${elementStyle.fontFamily}`;
      const widthOf = (text: string) => measureTextWidth(font, text);
      const available =
        group.clientWidth -
        (parseFloat(groupStyle.paddingLeft) || 0) -
        (parseFloat(groupStyle.paddingRight) || 0);
      const endpoints =
        widthOf(currentNames[0]!) +
        widthOf(currentNames[currentNames.length - 1]!) +
        widthOf(" .. ");
      const nextCrowded = widthOf(currentFull) > available;
      const availableForMiddles = Math.max(0, available - endpoints);
      const nextVisibleMiddles = nextCrowded
        ? senderMiddlesThatFit({
            names: currentNames,
            available: availableForMiddles,
            fromEnd: true,
            widthOf,
          })
        : [];
      setLayout((current) =>
        current.namesKey === namesKey &&
        current.crowded === nextCrowded &&
        stringArraysEqual(current.visibleMiddles, nextVisibleMiddles)
          ? current
          : {
              namesKey,
              crowded: nextCrowded,
              visibleMiddles: nextVisibleMiddles,
            },
      );
    };
    measure();
    return observeSharedResize(group, measure);
  }, [namesKey, model.draft]);

  return (
    <span
      ref={ref}
      data-user-content=""
      className="mail-row-sender"
      title={full}
    >
      {model.draft ? (
        <>
          <span className="mail-row-draft">
            {model.autoDraft
              ? t("mail.compose.autoDraft")
              : t("mail.compose.draft")}{" "}
          </span>
          {compactDraft ? draftPrefix + full : <span>{draftPrefix}</span>}
        </>
      ) : null}
      {model.draft && compactDraft ? null : collapsed ? (
        <>
          <span className="mail-row-sender-name">{names[0]}</span>
          <span className="mail-row-sender-ellipsis"> .. </span>
          {[...visibleMiddles, names[names.length - 1]!].map((name, index) => (
            <span
              className="mail-row-sender-name"
              key={`${name}-${index}`}
              data-mail-row-sender-middle={
                index < visibleMiddles.length ? "true" : undefined
              }
            >
              {name}
              {index < visibleMiddles.length ? (
                <span className="mail-row-sender-separator">, </span>
              ) : null}
            </span>
          ))}
        </>
      ) : (
        names.map((name, index) => (
          <span className="mail-row-sender-name" key={`${name}-${index}`}>
            {name}
            {index < names.length - 1 ? (
              <span className="mail-row-sender-separator">, </span>
            ) : null}
          </span>
        ))
      )}
    </span>
  );
}

export const InboxSenderNames = memo(
  InboxSenderNamesImpl,
  areInboxSenderNamesPropsEqual,
);
InboxSenderNames.displayName = "InboxSenderNames";
