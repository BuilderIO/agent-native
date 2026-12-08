import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, waitFor, within } from "storybook/test";

import { PropertyNumber } from "../../../src/ui/base-ui/layout-properties.js";
import {
  PropertyTokenCombobox,
  type PropertyTokenListStatus,
  type PropertyTokenOptionGroup,
} from "../../../src/ui/base-ui/property-token-combobox.js";

const spacing = [
  { id: "space-1", label: "space-1", value: 4 },
  { id: "space-2", label: "space-2", value: 8 },
  { id: "space-3", label: "space-3", value: 12 },
];
const presets = [
  { id: "tight", label: "Tight", value: 1.1 },
  { id: "normal", label: "Normal", value: 1.4 },
];

function Field({
  status = "ready",
  mixed = false,
  initialToken,
  creates = false,
}: {
  status?: PropertyTokenListStatus;
  mixed?: boolean;
  initialToken?: string;
  creates?: boolean;
}) {
  const [token, setToken] = useState(initialToken);
  const [value, setValue] = useState(
    spacing.find((t) => t.id === initialToken)?.value ?? 8,
  );
  const groups: PropertyTokenOptionGroup[] = [
    {
      id: "spacing",
      label: "Spacing",
      options: spacing.map((t) => ({
        id: t.id,
        label: t.label,
        detail: String(t.value),
        selected: t.id === token,
        onSelect: () => {
          setToken(t.id);
          setValue(t.value);
        },
      })),
    },
    {
      id: "presets",
      label: "Presets",
      options: presets.map((p) => ({
        id: p.id,
        label: p.label,
        detail: String(p.value),
        onSelect: () => {
          setToken(undefined);
          setValue(p.value);
        },
      })),
    },
  ];
  return (
    <div style={{ inlineSize: "min(100%, 14rem)" }}>
      <PropertyTokenCombobox
        groups={status === "ready" ? groups : []}
        status={status}
        mixed={mixed}
        bound={
          token ? { label: token, detach: () => setToken(undefined) } : null
        }
        refocusKey={token}
        {...(creates && {
          draftRows: (query: string) =>
            Number.isFinite(Number(query))
              ? {
                  use: `Use ${query}`,
                  create: {
                    label: `Create token from ${query}…`,
                    form: (api) => (
                      <button
                        type="button"
                        onClick={() => {
                          setToken(`space-${query}`);
                          setValue(Number(query));
                          api.done();
                        }}
                      >
                        Create space-{query}
                      </button>
                    ),
                  },
                }
              : null,
        })}
      >
        {(field) => (
          <PropertyNumber
            bare
            label="Gap"
            value={mixed ? null : value}
            placeholder={mixed ? "Mixed" : undefined}
            expressions={{}}
            textValue={field.textValue}
            onEdit={(edit) => {
              if (edit.phase === "commit") setValue(edit.value);
            }}
            onKeyDown={field.onKeyDown}
            onDraftChange={field.onDraftChange}
            inputProps={field.inputProps}
            apiRef={field.apiRef}
            suffix={field.suffix}
          />
        )}
      </PropertyTokenCombobox>
    </div>
  );
}

export default {
  title: "Components/Property Token Combobox",
  component: PropertyTokenCombobox,
  parameters: {
    docs: {
      description: {
        component:
          "A numeric field that binds to a named value. ArrowDown or the button opens a list of groups and presets with nothing highlighted; typing filters it, and a typed number lists the tokens that equal it, a row that uses it and a row that opens a create form.",
      },
    },
  },
} satisfies Meta;

export const Unbound: StoryObj = {
  render: () => <Field />,
  play: async ({ canvas, canvasElement, userEvent }) => {
    const input = canvas.getByRole("combobox", { name: "Gap" });
    await userEvent.click(input);
    await userEvent.keyboard("{ArrowDown}");
    const list = within(canvasElement.ownerDocument.body);
    await expect(await list.findAllByRole("option")).toHaveLength(5);
    await userEvent.keyboard("{ArrowDown}{Enter}");
    await expect(input).toHaveValue("space-1");
  },
};

export const TypedValue: StoryObj = {
  render: () => <Field creates />,
  play: async ({ canvas, canvasElement, userEvent }) => {
    const input = canvas.getByRole("combobox", { name: "Gap" });
    await userEvent.click(input);
    await userEvent.keyboard("45");
    const list = within(canvasElement.ownerDocument.body);
    await waitFor(async () => {
      await expect(list.getByRole("option", { name: "Use 45" })).toBeVisible();
      await expect(
        list.getByRole("option", { name: "Create token from 45…" }),
      ).toBeVisible();
    });
  },
};

export const Bound: StoryObj = {
  render: () => <Field initialToken="space-2" />,
};

export const Mixed: StoryObj = { render: () => <Field mixed /> };

export const Loading: StoryObj = {
  render: () => <Field status="loading" />,
  parameters: {
    docs: { story: { inline: false, autoplay: true, height: "200px" } },
  },
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Tokens" }));
    const list = await within(canvasElement.ownerDocument.body).findByRole(
      "listbox",
      { name: "Tokens" },
    );
    await expect(list).toHaveTextContent("Loading");
  },
};

export const LoadFailed: StoryObj = {
  render: () => <Field status="error" />,
  parameters: {
    docs: { story: { inline: false, autoplay: true, height: "200px" } },
  },
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Tokens" }));
    const list = await within(canvasElement.ownerDocument.body).findByRole(
      "listbox",
      { name: "Tokens" },
    );
    await expect(list).toHaveTextContent("Could not load tokens");
  },
};
