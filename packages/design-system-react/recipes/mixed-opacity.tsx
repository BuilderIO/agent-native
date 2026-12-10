import { Button } from "@agent-native/design-system-react/button";
import { Inline, Stack } from "@agent-native/design-system-react/layout";
import {
  PropertyNumber,
  evaluateRelativeEdit,
} from "@agent-native/design-system-react/layout-properties";
import { ThemeProvider } from "@agent-native/design-system-react/theme-provider";
import { useState } from "react";

/** Adjust mixed opacity across a selection with one undo */
export default function MixedOpacity() {
  const [values, setValues] = useState([25, 70, 90]);
  const [history, setHistory] = useState<number[][]>([]);
  const [draft, setDraft] = useState<number | null>(null);
  const [first] = values;
  const shared = values.every((value) => value === first)
    ? (first ?? null)
    : null;
  const limits = { unit: "%", min: 0, max: 100, precision: 0 };
  function commit(next: number[]) {
    setDraft(null);
    if (next.some((value, index) => value !== values[index])) {
      setHistory([...history, values]);
      setValues(next);
    }
  }
  return (
    <ThemeProvider density="compact" style={{ width: "min(22rem, 84vw)" }}>
      <Stack gap={3}>
        <Inline gap={2} aria-hidden>
          {values.map((value, index) => (
            <div
              key={index}
              style={{
                flex: 1,
                height: 64,
                opacity: (draft ?? value) / 100,
                background: "var(--brand-9)",
              }}
            />
          ))}
        </Inline>
        <output>
          {values.map((value) => (draft ?? value) + "%").join(" · ")}
        </output>
        <PropertyNumber
          label="Opacity"
          prefix="Opacity"
          value={draft ?? shared}
          placeholder="Mixed"
          min={0}
          max={100}
          expressions={limits}
          onEdit={(edit) => {
            if (edit.phase === "commit") commit(values.map(() => edit.value));
            else setDraft(edit.phase === "preview" ? edit.value : null);
          }}
          onRelativeEdit={({ expression }) => {
            const next: number[] = [];
            for (const value of values) {
              const result = evaluateRelativeEdit(expression, value, limits);
              if (!result) return;
              next.push(result.value);
            }
            commit(next);
          }}
        />
        <Button
          variant="surface"
          color="gray"
          style={{ alignSelf: "end" }}
          disabled={history.length === 0}
          onClick={() => {
            const previous = history.at(-1);
            if (!previous) return;
            setDraft(null);
            setValues(previous);
            setHistory(history.slice(0, -1));
          }}
        >
          Undo
        </Button>
      </Stack>
    </ThemeProvider>
  );
}
