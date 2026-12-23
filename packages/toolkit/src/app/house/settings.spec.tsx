// @vitest-environment happy-dom
import { act, useState, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";

import {
  ActionButton,
  Checkbox,
  Picker,
  Switch,
  TextArea,
  TextField,
} from "../../design-system/index";
import { SettingsSections } from "./settings";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let root: Root;
let host: HTMLDivElement;
afterEach(async () => {
  // oxlint-disable-next-line typescript/no-unnecessary-condition -- toolkit tsconfig does not enable noUncheckedIndexedAccess, so the type hides a value that is undefined at runtime
  if (root) await act(() => root.unmount());
  // oxlint-disable-next-line typescript/no-unnecessary-condition -- toolkit tsconfig does not enable noUncheckedIndexedAccess, so the type hides a value that is undefined at runtime
  host?.remove();
});
async function mount(children: ReactNode) {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(() =>
    root.render(
      <SettingsSections
        sections={[
          {
            id: "test",
            rows: [
              {
                id: "settings.test.body",
                label: "Fixture",
                kind: "custom",
                component: () => <>{children}</>,
                reason: "Adapter regression fixture",
              },
            ],
          },
        ]}
      />,
    ),
  );
}

for (const [name, Control] of [
  ["checkbox", Checkbox],
  ["switch", Switch],
] as const) {
  it(`${name} label text activates the named, described control`, async () => {
    const changed = vi.fn();
    function Fixture() {
      const [checked, setChecked] = useState(false);
      return (
        <Control
          checked={checked}
          onChange={(next) => {
            changed(next);
            setChecked(next);
          }}
          label="Updates"
          description="Daily summary"
        />
      );
    }
    await mount(<Fixture />);
    // oxlint-disable-next-line typescript/no-non-null-assertion -- the test just asserted this element exists
    const control = host.querySelector(`[role="${name}"]`)!;
    // oxlint-disable-next-line typescript/no-non-null-assertion -- the test just asserted this element exists
    const label = document.getElementById(
      // oxlint-disable-next-line typescript/no-non-null-assertion -- the test just asserted this element exists
      control.getAttribute("aria-labelledby")!,
    )!;
    expect(label.textContent).toBe("Updates");
    expect(
      // oxlint-disable-next-line typescript/no-non-null-assertion -- the test just asserted this element exists
      document.getElementById(control.getAttribute("aria-describedby")!)
        ?.textContent,
    ).toBe("Daily summary");
    await act(() => label.click());
    expect(changed).toHaveBeenCalledExactlyOnceWith(true);
    expect(control.getAttribute("aria-checked")).toBe("true");
  });
}
for (const kind of ["text", "textarea", "picker"] as const) {
  it(`${kind} announces an associated validation error`, async () => {
    const props = {
      label: "Title",
      description: "Details",
      invalid: true,
      errorMessage: "Required",
      value: "",
      onChange: vi.fn(),
      "aria-describedby": "external",
    };
    await mount(
      kind === "text" ? (
        <TextField {...props} />
      ) : kind === "textarea" ? (
        <TextArea {...props} />
      ) : (
        <Picker
          mode="select"
          {...props}
          options={[{ value: "x", label: "Example" }]}
        />
      ),
    );
    // oxlint-disable-next-line typescript/no-non-null-assertion -- the test just asserted this element exists
    const control = host.querySelector(
      kind === "text"
        ? "input"
        : kind === "textarea"
          ? "textarea"
          : '[role="combobox"]',
    )!;
    // oxlint-disable-next-line typescript/no-non-null-assertion -- the test just asserted this element exists
    const ids = control.getAttribute("aria-describedby")!.split(" ");
    expect(ids).toContain("external");
    const error = ids
      .map((id) => document.getElementById(id))
      .find((node) => node?.textContent === "Required");
    expect(error?.getAttribute("role")).toBe("alert");
    expect(control.getAttribute("aria-invalid")).toBe("true");
  });
}
it("calls onPress then onClick even when either prevents default", async () => {
  const calls: string[] = [];
  await mount(
    <ActionButton
      onPress={(event) => {
        calls.push("press");
        event?.preventDefault();
      }}
      onClick={(event) => {
        calls.push("click");
        event.preventDefault();
      }}
    >
      Save
    </ActionButton>,
  );
  const button = host.querySelector("button");
  if (!button) throw new Error("Expected button");
  await act(() => button.click());
  expect(calls).toEqual(["press", "click"]);
});
it("keeps an initially open picker inside the house root on every mount", async () => {
  const escaped: Element[] = [];
  const observer = new MutationObserver((records) => {
    for (const record of records)
      for (const node of record.addedNodes) {
        if (node instanceof Element) {
          for (const popup of [
            node,
            ...node.querySelectorAll('[role="listbox"]'),
          ]) {
            if (
              popup.matches('[role="listbox"]') &&
              !popup.closest("[data-house-settings]")
            )
              escaped.push(popup);
          }
        }
      }
  });
  observer.observe(document.body, { childList: true, subtree: true });
  try {
    await mount(
      <Picker
        mode="select"
        open
        label="Choice"
        value="x"
        onChange={vi.fn()}
        options={[{ value: "x", label: "Example" }]}
      />,
    );
    expect(
      host.querySelector('[data-house-settings] [role="listbox"]'),
    ).not.toBeNull();
    expect(escaped).toEqual([]);
  } finally {
    observer.disconnect();
  }
});

for (const kind of ["toggle", "checkbox"] as const) {
  it(`${kind} schema row label activates its existing binding`, async () => {
    const changed = vi.fn();
    function Fixture() {
      const [value, setValue] = useState(false);
      return (
        <SettingsSections
          sections={[
            {
              id: "boolean-row",
              rows: [
                {
                  id: "settings.test.boolean",
                  kind,
                  label: "Row updates",
                  description: "Daily row summary",
                  binding: {
                    value,
                    set: (next) => {
                      changed(next);
                      setValue(next);
                    },
                  },
                },
              ],
            },
          ]}
        />
      );
    }
    await mount(<Fixture />);
    const row = host.querySelector(
      '[data-rid="settings.test.boolean"][data-part="settings.row"]',
    );
    if (!row) throw new Error("Expected boolean settings row");
    const label = Array.from(row.querySelectorAll("span")).find(
      (node) => node.textContent === "Row updates",
    );
    if (!label) throw new Error("Expected Row updates label");
    await act(() => label.click());
    expect(changed).toHaveBeenCalledExactlyOnceWith(true);
    expect(row.querySelector('[aria-checked="true"]')).not.toBeNull();
  });
}
