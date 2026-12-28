import { cursorTrial } from "./cursor-performance";

export const vsCodePerformance = {
  summary: cursorTrial.summary,
  scope: cursorTrial.scope,
  method: cursorTrial.method,
  limits:
    "We timed large edits and saves only. Opening the files and accepting the large-file warning in VS Code (OSS) were outside the timed jobs.",
  evidence: "How we score speed",
};
