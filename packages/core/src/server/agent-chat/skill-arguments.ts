import { stripAgentChatContextFromMessage } from "../../shared/agent-chat-context.js";

const FRONTMATTER_BLOCK = /^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/;

const PLACEHOLDER =
  /(\\*)\$(?:ARGUMENTS\[(\d+)\]|(ARGUMENTS)(?!\w)|(\d+)|([A-Za-z_]\w*))/g;

/** What was typed after `/skillName` in a message, or the whole message when it has no `/skillName`. */
export function skillInvocationArguments(
  message: string,
  skillName: string,
): string {
  const typed = stripAgentChatContextFromMessage(message);
  const command = new RegExp(
    `(?:^|\\s)/${skillName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?=\\s|$)`,
  ).exec(typed);
  return (
    command ? typed.slice(command.index + command[0].length) : typed
  ).trim();
}

/** Splits typed arguments on whitespace, with single or double quotes grouping words. */
export function splitSkillArguments(input: string): string[] {
  const args: string[] = [];
  let current = "";
  let inToken = false;
  let quote: '"' | "'" | null = null;
  for (let index = 0; index < input.length; index += 1) {
    const char = input.charAt(index);
    if (quote) {
      if (char === quote) {
        quote = null;
      } else if (
        char === "\\" &&
        quote === '"' &&
        (input[index + 1] === '"' || input[index + 1] === "\\")
      ) {
        current += input[index + 1];
        index += 1;
      } else {
        current += char;
      }
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
      inToken = true;
      continue;
    }
    if (/\s/.test(char)) {
      if (inToken) args.push(current);
      current = "";
      inToken = false;
      continue;
    }
    current += char;
    inToken = true;
  }
  if (inToken) args.push(current);
  return args;
}

/**
 * Fills a skill's argument placeholders with what the person typed after
 * `/name`, following Claude Code's rules:
 *
 * - `$ARGUMENTS` is everything typed.
 * - `$ARGUMENTS[N]` and its shorthand `$N` are the Nth argument, counting
 *   from 0. Arguments split on spaces, and quotes group words.
 * - `$name` is the argument at a name's position in `argumentNames`, the
 *   skill's `arguments` setting.
 * - An indexed placeholder with no argument stays as written; a named one
 *   with no argument becomes empty. `$` followed by any other word stays.
 * - One backslash before `$` keeps the placeholder as written (`\$1.00`
 *   reads `$1.00`); two backslashes stay and the placeholder still fills.
 *
 * Only the skill's body is filled; its frontmatter stays as written.
 */
export function applySkillArguments(
  content: string,
  typed: string,
  argumentNames: readonly string[] = [],
): string {
  const frontmatter = content.match(FRONTMATTER_BLOCK)?.[0] ?? "";
  const body = content.slice(frontmatter.length);
  const all = typed.trim();
  const args = splitSkillArguments(all);
  const filled = body.replace(
    PLACEHOLDER,
    (
      match: string,
      backslashes: string,
      arrayIndex: string | undefined,
      allArgs: string | undefined,
      shortIndex: string | undefined,
      name: string | undefined,
    ) => {
      if (backslashes.length === 1) return match.slice(1);
      const index = arrayIndex ?? shortIndex;
      let value: string | undefined;
      if (allArgs) {
        value = all;
      } else if (index !== undefined) {
        value = args[Number(index)];
      } else if (name !== undefined) {
        const position = argumentNames.indexOf(name);
        if (position !== -1) value = args[position] ?? "";
      }
      return value === undefined ? match : `${backslashes}${value}`;
    },
  );
  return `${frontmatter}${filled}`;
}
