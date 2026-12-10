// @vitest-environment happy-dom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PEEK_CLOSE_DELAY_MS, usePeekIntent } from "./review-peek-intent";

type Intent = ReturnType<typeof usePeekIntent>;

let root: Root;
let host: HTMLElement;
let intent: Intent;

function Probe() {
  intent = usePeekIntent();
  return null;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.createElement("div");
  root = createRoot(host);
  act(() => root.render(<Probe />));
});

afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const advance = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

describe("usePeekIntent", () => {
  it("is wanted from the moment the pointer enters", () => {
    expect(intent.wanted).toBe(false);
    act(() => intent.enter());
    expect(intent.wanted).toBe(true);
  });

  it("holds through the close delay and then closes", () => {
    act(() => intent.enter());
    act(() => intent.leave());
    advance(PEEK_CLOSE_DELAY_MS - 1);
    expect(intent.wanted).toBe(true);
    advance(1);
    expect(intent.wanted).toBe(false);
  });

  it("stays open when the pointer travels from the pin onto the peek", () => {
    act(() => intent.enter());
    act(() => intent.leave());
    advance(PEEK_CLOSE_DELAY_MS / 2);
    act(() => intent.enter());
    advance(PEEK_CLOSE_DELAY_MS * 3);
    expect(intent.wanted).toBe(true);
  });

  it("closes once the pointer leaves the peek as well", () => {
    act(() => intent.enter());
    act(() => intent.leave());
    act(() => intent.enter());
    act(() => intent.leave());
    advance(PEEK_CLOSE_DELAY_MS);
    expect(intent.wanted).toBe(false);
  });

  it("follows keyboard focus at once and independently of the pointer", () => {
    act(() => intent.focus());
    expect(intent.wanted).toBe(true);
    act(() => intent.enter());
    act(() => intent.leave());
    advance(PEEK_CLOSE_DELAY_MS);
    expect(intent.wanted).toBe(true);
    act(() => intent.blur());
    expect(intent.wanted).toBe(false);
  });

  it("dismiss drops the pointer's hold and any pending close", () => {
    act(() => intent.enter());
    act(() => intent.leave());
    act(() => intent.dismiss());
    expect(intent.wanted).toBe(false);
    advance(PEEK_CLOSE_DELAY_MS);
    expect(intent.wanted).toBe(false);
  });

  it("does not fire a pending close after unmount", () => {
    act(() => intent.enter());
    act(() => intent.leave());
    act(() => root.unmount());
    expect(() => advance(PEEK_CLOSE_DELAY_MS)).not.toThrow();
    root = createRoot(host);
  });
});
