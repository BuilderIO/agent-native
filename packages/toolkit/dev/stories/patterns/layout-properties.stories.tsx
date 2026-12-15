import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fireEvent, waitFor } from "storybook/test";

import { Button } from "../../../src/ui/base-ui/button.js";
import {
  SelectionLabel,
  SelectionOutline,
} from "../../../src/ui/base-ui/canvas-selection.js";
import {
  Inspector,
  InspectorHeader,
  InspectorSection,
  InspectorSectionHeader,
  InspectorContent,
} from "../../../src/ui/base-ui/inspector.js";
import {
  canLockAspectRatio,
  LayoutDimensions,
  PropertyNumber,
  resizeLayout,
  type LayoutDimensionsValue,
  type LayoutResize,
  type PropertyEdit,
} from "../../../src/ui/base-ui/layout-properties.js";
import { Inline, Stack } from "../../../src/ui/base-ui/layout.js";
import guide from "./layout-properties.docs.md?raw";

interface Frame extends LayoutDimensionsValue {
  id: string;
  paint: string;
}
const original: Frame[] = [
  {
    id: "Title",
    width: 160,
    height: 40,
    aspectRatio: 4,
    paint: "var(--info-4)",
  },
  {
    id: "Subtitle",
    width: 120,
    height: 48,
    aspectRatio: null,
    paint: "var(--warning-4)",
  },
];
function common<T>(values: readonly T[], mixed: T): T {
  return values.every((v) => v === values[0]) ? values[0] : mixed;
}

function MixedLayout() {
  const [frames, setFrames] = useState(original);
  const [preview, setPreview] = useState<LayoutResize | null>(null);
  const [history, setHistory] = useState<Frame[][]>([]);
  const shown = preview ? frames.map((f) => resizeLayout(f, preview)) : frames;
  function save(next: Frame[]) {
    setHistory((previous) => [...previous, frames]);
    setFrames(next);
  }
  function edit(e: PropertyEdit<LayoutResize>) {
    if (e.phase === "preview") {
      setPreview(e.value);
      return;
    }
    setPreview(null);
    if (e.phase === "commit") {
      const next = frames.map((f) => resizeLayout(f, e.value));
      if (
        next.some(
          (f, i) =>
            f.width !== frames[i].width || f.height !== frames[i].height,
        )
      )
        save(next);
    }
  }
  return (
    <div className="grid gap-4 bg-surface-sunken p-4 md:grid-cols-[minmax(0,1fr)_280px]">
      <div className="flex min-w-0 flex-col items-start gap-3 overflow-auto p-4">
        {shown.map((f) => (
          <div key={f.id}>
            <p className="mb-1 text-xs">{f.id}</p>
            <div
              role="img"
              aria-label={f.id + " frame"}
              style={{ width: f.width, height: f.height, background: f.paint }}
              className="outline outline-1 outline-[var(--line-focus)]"
            />
          </div>
        ))}
      </div>
      <Inspector aria-label="Selection properties">
        <InspectorHeader>
          <h2 className="type-label">2 frames</h2>
          <Button
            variant="ghost"
            disabled={!history.length}
            onClick={() => {
              const last = history.at(-1);
              if (last) {
                setPreview(null);
                setFrames(last);
                setHistory(history.slice(0, -1));
              }
            }}
          >
            Undo
          </Button>
        </InspectorHeader>
        <InspectorSection>
          <InspectorSectionHeader>
            <h3 className="type-label">Layout</h3>
          </InspectorSectionHeader>
          <InspectorContent>
            <LayoutDimensions
              width={common(
                shown.map((f) => f.width),
                null,
              )}
              height={common(
                shown.map((f) => f.height),
                null,
              )}
              locked={common<boolean | "mixed">(
                frames.map((f) => f.aspectRatio !== null),
                "mixed",
              )}
              lockDisabled={shown.some(
                (f) =>
                  f.aspectRatio === null &&
                  !canLockAspectRatio(f.width, f.height),
              )}
              limits={{ min: 1 }}
              onEdit={edit}
              onLockChange={(lock) =>
                save(
                  frames.map((f) => ({
                    ...f,
                    aspectRatio: lock
                      ? (f.aspectRatio ?? f.width / f.height)
                      : null,
                  })),
                )
              }
            />
          </InspectorContent>
        </InspectorSection>
      </Inspector>
    </div>
  );
}
export default {
  title: "Patterns/Layout Properties",
  component: LayoutDimensions,
  parameters: {
    docs: { description: { component: guide } },
  },
} satisfies Meta;
export const MixedSelection: StoryObj = { render: () => <MixedLayout /> };
const mouse = {
  pointerId: 1,
  pointerType: "mouse",
  isPrimary: true,
  clientY: 20,
};
function pressScrub(handle: Element, x: number) {
  return fireEvent.pointerDown(handle, {
    ...mouse,
    button: 0,
    buttons: 1,
    clientX: x,
  });
}
function moveScrub(handle: Element, x: number, movementX: number) {
  return fireEvent.pointerMove(handle, {
    ...mouse,
    button: -1,
    buttons: 1,
    clientX: x,
    movementX,
  });
}
function releaseScrub(handle: Element, x: number) {
  return fireEvent.pointerUp(handle, {
    ...mouse,
    button: 0,
    buttons: 0,
    clientX: x,
  });
}

export const EditAndUndo: StoryObj = {
  render: () => <MixedLayout />,
  play: async ({ canvas, userEvent }) => {
    const width = canvas.getByRole("textbox", { name: "Width" }),
      height = canvas.getByRole("textbox", { name: "Height" });
    const title = canvas.getByRole("img", { name: "Title frame" }),
      subtitle = canvas.getByRole("img", { name: "Subtitle frame" });
    const undo = canvas.getByRole("button", { name: "Undo" });
    await expect(width).toHaveAttribute("placeholder", "Mixed");
    await expect(width).toHaveValue("");
    await userEvent.type(width, "240");
    await expect(title).toHaveStyle({ width: "240px", height: "60px" });
    await expect(subtitle).toHaveStyle({ width: "240px", height: "48px" });
    await expect(undo).toBeDisabled();
    await userEvent.keyboard("{Escape}");
    await expect(title).toHaveStyle({ width: "160px", height: "40px" });
    await expect(subtitle).toHaveStyle({ width: "120px", height: "48px" });
    await userEvent.type(canvas.getByRole("textbox", { name: "Width" }), "200");
    await userEvent.keyboard("{Enter}");
    await expect(title).toHaveStyle({ width: "200px", height: "50px" });
    await expect(subtitle).toHaveStyle({ width: "200px", height: "48px" });
    await expect(height).toHaveValue("");
    const scrub = canvas.getByText("W", { selector: "label" });
    await pressScrub(scrub, 100);
    await moveScrub(scrub, 112, 12);
    await moveScrub(scrub, 120, 8);
    await releaseScrub(scrub, 120);
    await expect(title).toHaveStyle({ width: "220px", height: "55px" });
    await userEvent.click(undo);
    await expect(title).toHaveStyle({ width: "200px", height: "50px" });
    await userEvent.click(undo);
    await expect(undo).toBeDisabled();
    await expect(title).toHaveStyle({ width: "160px", height: "40px" });
    await expect(subtitle).toHaveStyle({ width: "120px", height: "48px" });
  },
};

export const InterruptedScrub: StoryObj = {
  render: () => (
    <fieldset>
      <MixedLayout />
    </fieldset>
  ),
  play: async ({ canvas, userEvent }) => {
    const title = canvas.getByRole("img", { name: "Title frame" });
    const undo = canvas.getByRole("button", { name: "Undo" });
    for (const interruption of [
      "pointercancel",
      "second-pointer",
      "blur",
      "fieldset",
    ]) {
      const label = canvas.getByText("W", { selector: "label" });
      const fieldset = label.closest("fieldset");
      if (!fieldset) throw new Error("Missing layout fieldset");
      await pressScrub(label, 50);
      await moveScrub(label, 70, 20);
      await expect(title).not.toHaveStyle({ width: "160px" });
      if (interruption === "pointercancel")
        await fireEvent.pointerCancel(label, { pointerId: 1 });
      else if (interruption === "second-pointer") {
        await fireEvent.pointerDown(label, {
          pointerId: 9,
          pointerType: "touch",
          isPrimary: false,
          button: 0,
        });
        await fireEvent.pointerUp(label, {
          pointerId: 9,
          pointerType: "touch",
        });
      } else if (interruption === "fieldset") {
        fieldset.disabled = true;
      } else window.dispatchEvent(new Event("blur"));
      await waitFor(() =>
        expect(title).toHaveStyle({ width: "160px", height: "40px" }),
      );
      const handle = canvas.getByText("W", { selector: "label" });
      await moveScrub(handle, 80, 10);
      await releaseScrub(handle, 80);
      await expect(canvas.getByRole("textbox", { name: "Width" })).toHaveValue(
        "",
      );
      fieldset.disabled = false;
      await expect(undo).toBeDisabled();
    }
    await userEvent.type(canvas.getByRole("textbox", { name: "Width" }), "180");
    await userEvent.keyboard("{Enter}");
    await expect(title).toHaveStyle({ width: "180px", height: "45px" });
    await userEvent.click(undo);
    await expect(undo).toBeDisabled();
  },
};

const cover = new URL(
  "../../../../../templates/assets/public/library-presets/prismatic-paper-cut/kirigami.webp",
  import.meta.url,
).href;
const frameWidth = 320;

function ValidatedDimension() {
  const [widths, setWidths] = useState([160]);
  const [draft, setDraft] = useState<number | null>(null);
  const width = widths.at(-1);
  if (width === undefined) throw new Error("Width history is empty");
  const value = draft ?? width;
  const invalid = value > frameWidth;
  const shown = invalid ? width : value;
  return (
    <Inline wrap align="stretch" gap={0} style={{ minBlockSize: "100dvh" }}>
      <Stack
        align="center"
        justify="center"
        gap={2}
        style={{
          flex: "4 1 360px",
          minInlineSize: 0,
          padding: "var(--space-5) var(--space-3)",
          background: "var(--surface-sunken)",
        }}
      >
        <Stack
          gap={2}
          style={{ inlineSize: frameWidth, maxInlineSize: "100%" }}
        >
          <Inline
            justify="space-between"
            className="type-label"
            style={{ color: "var(--fg-muted)" }}
          >
            <span>Exhibition poster</span>
            <span>{frameWidth} px</span>
          </Inline>
          <Stack
            align="center"
            gap={4}
            style={{
              background: "var(--surface-raised)",
              boxShadow: "var(--shadow-2)",
              paddingBlock: "var(--space-5)",
            }}
          >
            <strong
              style={{
                fontSize: "var(--font-size-6)",
                letterSpacing: "-0.04em",
              }}
            >
              Paper Studies
            </strong>
            <Stack align="center" gap={2} style={{ inlineSize: "100%" }}>
              <div
                style={{ position: "relative", width: shown, maxWidth: "100%" }}
              >
                <img
                  src={cover}
                  alt="Layered paper cutout"
                  style={{
                    display: "block",
                    width: "100%",
                    height: 96,
                    objectFit: "cover",
                  }}
                />
                <SelectionOutline
                  selected
                  style={{ position: "absolute", inset: -3 }}
                />
              </div>
              <SelectionLabel selected dir="ltr">
                {shown} × 96
              </SelectionLabel>
            </Stack>
          </Stack>
        </Stack>
      </Stack>
      <Inspector
        aria-label="Selection properties"
        style={{
          flex: "1 1 260px",
          borderInlineStart: "1px solid var(--line-subtle)",
        }}
      >
        <InspectorHeader>
          <h2 className="type-label">Cover image</h2>
          <Button
            variant="ghost"
            disabled={widths.length === 1}
            onClick={() => {
              setDraft(null);
              setWidths((history) => history.slice(0, -1));
            }}
          >
            Undo
          </Button>
        </InspectorHeader>
        <InspectorSection>
          <InspectorSectionHeader>
            <h3 className="type-label">Dimensions</h3>
            <span className="text-xs text-fg-muted">Max {frameWidth} px</span>
          </InspectorSectionHeader>
          <InspectorContent>
            <PropertyNumber
              label="Width"
              prefix="Width"
              suffix="px"
              min={1}
              value={value}
              error={
                invalid
                  ? `Width exceeds the ${frameWidth} px parent frame.`
                  : null
              }
              onEdit={(edit) => {
                if (edit.phase === "cancel") {
                  setDraft(null);
                  return;
                }
                if (edit.phase === "preview" || edit.value > frameWidth) {
                  setDraft(edit.value);
                  return;
                }
                if (edit.value !== width)
                  setWidths((history) => [...history, edit.value]);
                setDraft(null);
              }}
            />
          </InspectorContent>
        </InspectorSection>
      </Inspector>
    </Inline>
  );
}
export const Validation: StoryObj = {
  parameters: { layout: "fullscreen", stage: "editor" },
  render: () => <ValidatedDimension />,
};
export const CorrectValidation: StoryObj = {
  ...Validation,
  play: async ({ canvas, userEvent }) => {
    const input = canvas.getByRole("textbox", { name: "Width" });
    const liveRegion = canvas.getByRole("alert");
    const undo = canvas.getByRole("button", { name: "Undo" });
    const image = canvas.getByRole("img", { name: "Layered paper cutout" });
    await expect(liveRegion).toBeEmptyDOMElement();
    await expect(image.parentElement).toHaveStyle({ width: "160px" });
    await userEvent.clear(input);
    await userEvent.type(input, "400");
    await expect(canvas.getByRole("alert")).toBe(liveRegion);
    await expect(input).toHaveAttribute("aria-invalid", "true");
    await expect(input).toHaveAccessibleDescription(
      "Width exceeds the 320 px parent frame.",
    );
    await expect(canvas.getByRole("alert")).toHaveTextContent(
      "Width exceeds the 320 px parent frame.",
    );
    await userEvent.keyboard("{Enter}");
    await expect(input).toHaveValue("400");
    await expect(image.parentElement).toHaveStyle({ width: "160px" });
    await expect(undo).toBeDisabled();
    await userEvent.clear(input);
    await userEvent.type(input, "200");
    await expect(image.parentElement).toHaveStyle({ width: "200px" });
    await expect(undo).toBeDisabled();
    await userEvent.keyboard("{Enter}");
    await expect(canvas.getByRole("alert")).toBe(liveRegion);
    await expect(liveRegion).toBeEmptyDOMElement();
    await expect(canvas.getByRole("textbox", { name: "Width" })).toHaveValue(
      "200",
    );
    await expect(
      canvas.getByRole("textbox", { name: "Width" }),
    ).not.toHaveAttribute("aria-invalid");
    await userEvent.click(undo);
    await expect(image.parentElement).toHaveStyle({ width: "160px" });
    await expect(undo).toBeDisabled();
    await userEvent.clear(input);
    await userEvent.type(input, "400{Escape}");
    const restored = canvas.getByRole("textbox", { name: "Width" });
    await expect(restored).toHaveFocus();
    await expect(restored).toHaveValue("160");
    await expect(liveRegion).toBeEmptyDOMElement();
    await expect(undo).toBeDisabled();
  },
};

function LocalizedPosition() {
  const [position, setPosition] = useState(-12.5);
  const [preview, setPreview] = useState<number | null>(null);
  return (
    <div className="grid max-w-72 gap-2">
      <PropertyNumber
        label="Horizontal position"
        prefix="X"
        locale="de-DE"
        step={0.25}
        value={preview ?? position}
        onEdit={(edit) => {
          if (edit.phase === "preview") setPreview(edit.value);
          else {
            if (edit.phase === "commit") setPosition(edit.value);
            setPreview(null);
          }
        }}
      />
      <output className="text-xs text-fg-muted" aria-label="Committed position">
        Stored value · {position}
      </output>
    </div>
  );
}

export const LocalizedPositionField: StoryObj = {
  render: () => <LocalizedPosition />,
  play: async ({ canvas, userEvent }) => {
    const input = canvas.getByRole("textbox", { name: "Horizontal position" });
    const committed = canvas.getByLabelText("Committed position");
    await expect(input).toHaveValue("-12,5");
    await userEvent.clear(input);
    await userEvent.type(input, "-8,75");
    await expect(committed).toHaveTextContent("-12.5");
    await userEvent.keyboard("{Enter}");
    await expect(input).toHaveValue("-8,75");
    await expect(committed).toHaveTextContent("-8.75");
    await userEvent.click(input);
    await userEvent.keyboard("{ArrowUp}");
    await expect(input).toHaveValue("-8,5");
    await expect(committed).toHaveTextContent("-8.5");
  },
};

function ExpressionFields() {
  const [width, setWidth] = useState(120);
  const [radius, setRadius] = useState<number | null>(null);
  return (
    <div className="flex max-w-72 flex-col gap-2">
      <PropertyNumber
        label="Width"
        prefix="W"
        value={width}
        expressions={{ unit: "px", displayUnit: "" }}
        onEdit={(edit) => {
          if (edit.phase === "commit") setWidth(edit.value);
        }}
      />
      <PropertyNumber
        label="Radius"
        prefix="R"
        value={radius}
        placeholder="Mixed"
        expressions={{ unit: "px", displayUnit: "" }}
        onEdit={(edit) => {
          if (edit.phase === "commit") setRadius(edit.value);
        }}
        onRelativeEdit={() => setRadius(8)}
      />
      <output className="text-xs text-fg-muted" aria-label="Committed width">
        Width · {width} px · Try *2 or +10
      </output>
    </div>
  );
}

/** Typed `+10`, `-5`, `*2` and `/2` change the previous value; `10+5` is evaluated. A mixed value shows its placeholder and commits the first thing typed. */
export const Expressions: StoryObj = {
  render: () => <ExpressionFields />,
  play: async ({ canvas, userEvent }) => {
    const input = canvas.getByRole("textbox", { name: "Width" });
    await userEvent.clear(input);
    await userEvent.type(input, "*2{Enter}");
    await expect(input).toHaveValue("240");
  },
};
