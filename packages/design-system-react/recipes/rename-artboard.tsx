import { Button } from "@agent-native/design-system-react/button";
import { Input } from "@agent-native/design-system-react/input";
import { Inline, Stack } from "@agent-native/design-system-react/layout";
import {
  Popover,
  PopoverTrigger,
  PopoverPopup,
  PopoverTitle,
} from "@agent-native/design-system-react/popover";
import { ThemeProvider } from "@agent-native/design-system-react/theme-provider";
import { useState } from "react";

/** Rename an artboard in a dismissible popover */
export default function RenameArtboard() {
  const [name, setName] = useState("Cover");
  const [draft, setDraft] = useState(name);
  const [open, setOpen] = useState(false);
  return (
    <ThemeProvider density="compact" style={{ width: "min(22rem, 84vw)" }}>
      <Stack gap={3}>
        <Inline justify="space-between" align="center">
          <output
            style={{
              overflow: "hidden",
              whiteSpace: "nowrap",
              textOverflow: "ellipsis",
            }}
          >
            {name}
          </output>
          <Popover
            open={open}
            onOpenChange={(next) => {
              if (next) setDraft(name);
              setOpen(next);
            }}
          >
            <PopoverTrigger render={<Button variant="surface" color="gray" />}>
              Rename
            </PopoverTrigger>
            <PopoverPopup>
              <PopoverTitle>Rename artboard</PopoverTitle>
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  if (!draft.trim()) return;
                  setName(draft.trim());
                  setOpen(false);
                }}
              >
                <Stack gap={2}>
                  <Input
                    aria-label="Artboard name"
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                  />
                  <Button type="submit" disabled={!draft.trim()}>
                    Apply
                  </Button>
                </Stack>
              </form>
            </PopoverPopup>
          </Popover>
        </Inline>
        <div
          style={{
            display: "grid",
            placeItems: "center",
            height: 180,
            background: "var(--surface-sunken)",
          }}
        >
          <div
            style={{
              width: 176,
              height: 124,
              padding: "var(--space-4)",
              background: "var(--surface-canvas)",
              boxShadow: "var(--shadow-1)",
            }}
          >
            <div
              style={{
                height: "65%",
                background:
                  "linear-gradient(135deg, var(--brand-4), var(--brand-10))",
              }}
            />
            <div
              style={{
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
                marginBlockStart: "var(--space-2)",
              }}
            >
              {name}
            </div>
          </div>
        </div>
      </Stack>
    </ThemeProvider>
  );
}
