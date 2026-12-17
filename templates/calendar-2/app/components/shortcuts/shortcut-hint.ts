export type ShortcutHintPart =
  | { kind: "key"; value: string }
  | { kind: "text"; value: string };

const shortcutHintToken =
  /⌘|⇧|⌥|⌃|\b(?:shift|option|alt|control|ctrl|command|cmd|return|enter|escape|esc|delete|backspace|tab|space)\b|\b[a-z0-9]\b|[←↑→↓]|[`.,?\/]/giu;

export function splitShortcutHint(value: string): ShortcutHintPart[] {
  if (/^\d[–-]\d,\d[–-]\d$/.test(value)) {
    return [{ kind: "key", value }];
  }

  const parts: ShortcutHintPart[] = [];
  let previousEnd = 0;

  const appendText = (text: string) => {
    const previous = parts[parts.length - 1];
    if (previous?.kind === "text") {
      previous.value += text;
    } else {
      parts.push({ kind: "text", value: text });
    }
  };

  for (const match of value.matchAll(shortcutHintToken)) {
    const token = match[0];
    const start = match.index ?? 0;
    const between = value.slice(previousEnd, start);

    if (between && !/^\s*(?:\+\s*)+$/.test(between)) {
      const previous = parts[parts.length - 1];
      if (
        !/^\s+$/.test(between) ||
        (previous?.kind !== "key" &&
          !(previous?.kind === "text" && /\s$/.test(previous.value)))
      ) {
        appendText(between);
      }
    }

    const isModifier =
      /^(?:shift|option|alt|control|ctrl|command|cmd|return|enter|escape|esc|delete|backspace|tab|space)$/i.test(
        token,
      );
    parts.push({
      kind: "key",
      value: isModifier ? token.toLowerCase() : token,
    });
    previousEnd = start + token.length;
  }

  const trailing = value.slice(previousEnd);
  if (trailing) appendText(trailing);

  return parts.length > 0 ? parts : [{ kind: "key", value }];
}

const nonMacKeyCaps: Record<string, string> = {
  "⌘": "Ctrl",
  "⌃": "Ctrl",
  "⇧": "Shift",
  "⌥": "Alt",
  shift: "Shift",
  option: "Alt",
  alt: "Alt",
  control: "Ctrl",
  ctrl: "Ctrl",
  command: "Ctrl",
  cmd: "Ctrl",
  return: "Enter",
  enter: "Enter",
  escape: "Esc",
  esc: "Esc",
  delete: "Backspace",
  backspace: "Backspace",
  tab: "Tab",
  space: "Space",
};

export function platformShortcutHintParts(
  parts: ShortcutHintPart[],
  isMac: boolean,
): ShortcutHintPart[] {
  if (isMac) return parts;
  const mapped = parts.map((part) =>
    part.kind === "key"
      ? {
          ...part,
          value: nonMacKeyCaps[part.value.toLowerCase()] ?? part.value,
        }
      : part,
  );
  const result: ShortcutHintPart[] = [];
  let run: ShortcutHintPart[] = [];
  const flush = () => {
    const ctrl = run.filter((part) => part.value === "Ctrl").slice(0, 1);
    result.push(...ctrl, ...run.filter((part) => part.value !== "Ctrl"));
    run = [];
  };
  for (const part of mapped) {
    if (part.kind === "key") run.push(part);
    else {
      flush();
      result.push(part);
    }
  }
  flush();
  return result;
}
