import type { Trial } from "../store-fieldwork";

// i18n-raw-literal-disable-file: Guide copy is published in English only.
const summary = "";
const method = "";
const limits = "";

export const dbdiagramTrial: Trial = {
  fullGroup: true,
  translatedNotes: ["speed.databaseAppsTimed"],
  summary,
  method: method + " " + limits,
  source:
    "https://github.com/BuilderIO/agent-native/blob/main/packages/docs/scripts/store-evidence/fieldwork/drawdb-chartdb/README.md",
  images: [],
  runs: [],
};

export const dbdiagramPerformance = {
  summary,
  method,
  limits,
  scope: "Median times for three jobs on one database with 2,000 tables",
  evidence: "How we timed it, and every run",
};
