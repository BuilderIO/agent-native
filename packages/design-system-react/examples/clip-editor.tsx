import { Button } from "@agent-native/design-system-react/button";
import { Checkbox } from "@agent-native/design-system-react/checkbox";
import { Grid, Inline, Stack } from "@agent-native/design-system-react/layout";
import {
  evaluateRelativeEdit,
  PropertyNumber,
} from "@agent-native/design-system-react/layout-properties";
import { ThemeProvider } from "@agent-native/design-system-react/theme-provider";
import { useState } from "react";

const initial = [
  { id: "intro", name: "Intro", seconds: 8 },
  { id: "scene", name: "Scene", seconds: 14 },
  { id: "credits", name: "Credits", seconds: 5 },
];
const limits = { min: 1, max: 30, unit: "s", precision: 1 };

export function ClipEditor() {
  const [history, setHistory] = useState([initial]);
  const [selected, select] = useState(["intro", "scene"]);
  const [preview, show] = useState<number | null>(null);
  const [error, report] = useState<string | null>(null);
  const latest = history.at(-1);
  if (!latest) throw new Error("Clip history is empty");
  const clips = latest;
  const targets = clips.filter((clip) => selected.includes(clip.id));
  const first = targets[0]?.seconds;
  const shared = targets.every((clip) => clip.seconds === first)
    ? (first ?? null)
    : null;

  function invalidDuration() {
    report("Enter a valid duration for every selected clip.");
  }

  function commit(change: (seconds: number) => number | undefined) {
    show(null);
    const next = [];
    for (const clip of clips) {
      const seconds = selected.includes(clip.id)
        ? change(clip.seconds)
        : clip.seconds;
      if (seconds === undefined) return invalidDuration();
      next.push({ ...clip, seconds });
    }
    report(null);
    if (next.some((clip, i) => clip.seconds !== clips[i]?.seconds))
      setHistory([...history, next]);
  }

  return (
    <ThemeProvider appearance="light">
      <Stack gap={3} style={{ maxWidth: 420 }}>
        <Inline align="center" justify="space-between">
          <strong>Clip duration</strong>
          <Button
            disabled={history.length === 1}
            onClick={() => {
              show(null);
              report(null);
              setHistory(history.slice(0, -1));
            }}
          >
            Undo
          </Button>
        </Inline>
        {clips.map((clip) => {
          const checked = selected.includes(clip.id);
          const seconds = checked && preview !== null ? preview : clip.seconds;
          return (
            <Grid
              key={clip.id}
              columns="auto 5em 1fr 4em"
              align="center"
              gap={2}
            >
              <Checkbox
                aria-label={clip.name}
                checked={checked}
                onCheckedChange={(on) => {
                  show(null);
                  report(null);
                  select(
                    on
                      ? [...selected, clip.id]
                      : selected.filter((id) => id !== clip.id),
                  );
                }}
              />
              <span>{clip.name}</span>
              <div
                aria-hidden
                style={{
                  background: "var(--accent-9)",
                  height: 12,
                  borderRadius: 3,
                  width: (seconds / limits.max) * 100 + "%",
                }}
              />
              <output aria-label={clip.name + " duration"}>{seconds} s</output>
            </Grid>
          );
        })}
        <PropertyNumber
          key={selected.join(",")}
          label="Duration"
          prefix="Duration"
          min={limits.min}
          max={limits.max}
          expressions={limits}
          placeholder={targets.length ? "Mixed" : "Select a clip"}
          disabled={!targets.length}
          value={preview ?? shared}
          error={error}
          onInvalidExpression={invalidDuration}
          onDraftChange={() => report(null)}
          onEdit={(edit) => {
            report(null);
            if (edit.phase === "commit") commit(() => edit.value);
            else show(edit.phase === "preview" ? edit.value : null);
          }}
          onRelativeEdit={({ expression }) =>
            commit(
              (value) => evaluateRelativeEdit(expression, value, limits)?.value,
            )
          }
        />
      </Stack>
    </ThemeProvider>
  );
}
