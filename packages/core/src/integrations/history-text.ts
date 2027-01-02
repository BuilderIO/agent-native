import type { IncomingMessage, IntegrationFileReference } from "./types.js";

export function fileReferenceLine(file: IntegrationFileReference): string {
  return `[file] ${file.name || file.id}${file.mimetype ? ` (${file.mimetype})` : ""}${file.permalink ? ` ${file.permalink}` : ""}`;
}

export function historyUserText(incoming: IncomingMessage): string {
  if (incoming.approvedToolCalls?.length) return incoming.text;
  const fileLines = (incoming.files ?? []).slice(0, 20).map(fileReferenceLine);
  return [incoming.text, ...fileLines].filter((line) => line.trim()).join("\n");
}
