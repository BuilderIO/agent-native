import { decodeRfc2047 } from "../../shared/mime-encoding.js";
import { decodeHtmlApostrophes } from "./inbox-text.js";

export function displayNameWithoutNote(value: string): string {
  if (!value.includes("(")) return value.replace(/^"|"$/g, "");
  const prefix = value.replace(/ ?\([\s\S]*$/, "");
  const closingQuote = new Map([
    ['"', '"'],
    ["'", "'"],
    ["“", "”"],
    ["‘", "’"],
  ]).get(prefix[0] ?? "");
  if (!closingQuote) return prefix;
  const content = prefix.slice(1);
  const closingIndex = content.indexOf(closingQuote);
  if (closingIndex < 0) return content || prefix;
  if (closingIndex === content.length - 1 && closingIndex > 0)
    return content.slice(0, -1);
  return prefix;
}

export function parseSenderHeader(value: string | undefined): {
  from: string;
  fromEmail: string;
} {
  if (!value?.trim()) return { from: "Unknown sender", fromEmail: "" };
  const trimmed = decodeHtmlApostrophes(value.trim());
  const match = trimmed.match(/^(.*?)\s*<([^<>]+)>$/);
  if (!match) {
    const decoded = decodeRfc2047(trimmed);
    const isEmail = /^[^\s@]+@[^\s@]+$/.test(decoded);
    return {
      from: isEmail
        ? decoded
        : /[<>]/.test(decoded)
          ? decoded.replace(/^"|"$/g, "")
          : displayNameWithoutNote(decoded) || decoded.replace(/^"|"$/g, ""),
      fromEmail: isEmail ? decoded : "",
    };
  }
  const decodedDisplay = decodeRfc2047(match[1]!.trim());
  return {
    from: displayNameWithoutNote(decodedDisplay) || match[2]!.trim(),
    fromEmail: match[2]!.trim(),
  };
}
