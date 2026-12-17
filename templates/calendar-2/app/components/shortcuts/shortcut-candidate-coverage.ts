import type { ShortcutBehaviorCandidate } from "./shortcut-behavior-coverage";

export type KeyboardCandidateStatus =
  | "internal"
  | "runtime-tested"
  | "runtime-unverified"
  | "unsupported";

export type KeyboardCandidateLedgerRow = {
  id: string;
  gesture: string;
  disposition: "candidate" | "duplicate" | "internal" | "unsupported";
  status: KeyboardCandidateStatus;
  behaviorSummary: string;
  reason: string;
  duplicateTarget?: string;
  browserTestCase?: string;
};

export const keyboardCandidateLedger: readonly KeyboardCandidateLedgerRow[] = [
  {
    id: "inventory-row-001",
    gesture: " ",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-002",
    gesture: " ",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-003",
    gesture: " ",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-004",
    gesture: " ",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-005",
    gesture: " ",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-006",
    gesture: " ",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-007",
    gesture: " ",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-008",
    gesture: " ",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-009",
    gesture: " ",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-010",
    gesture: " ",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-011",
    gesture: " ",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-012",
    gesture: " ",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-013",
    gesture: " ",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-014",
    gesture: " ",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-015",
    gesture: " ",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-016",
    gesture: " ",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-017",
    gesture: " ",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-018",
    gesture: " ",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified calendar state response",
    reason:
      "The focused browser cases do not assert the resulting calendar state for this key.",
  },
  {
    id: "inventory-row-019",
    gesture: " ",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified calendar state response",
    reason:
      "The focused browser cases do not assert the resulting calendar state for this key.",
  },
  {
    id: "inventory-row-020",
    gesture: " ",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified calendar state response",
    reason:
      "The focused browser cases do not assert the resulting calendar state for this key.",
  },
  {
    id: "inventory-row-021",
    gesture: "*",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-022",
    gesture: ".",
    disposition: "duplicate",
    status: "runtime-tested",
    behaviorSummary: "Open date navigation",
    reason:
      "This entry maps to an existing local behavior row exercised by the named browser case.",
    duplicateTarget: "date-picker key",
    browserTestCase:
      "exercises reachable shortcut behaviors with synthetic calendar state",
  },
  {
    id: "inventory-row-023",
    gesture: "/",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Focus search in an already-open command menu",
    reason:
      "The already-open search-focus path is not covered by a focused browser case.",
  },
  {
    id: "inventory-row-024",
    gesture: "0",
    disposition: "duplicate",
    status: "runtime-tested",
    behaviorSummary: "Switch to week layout",
    reason:
      "This entry maps to an existing local behavior row exercised by the named browser case.",
    duplicateTarget: "week-view digit",
    browserTestCase:
      "exercises reachable shortcut behaviors with synthetic calendar state",
  },
  {
    id: "inventory-row-025",
    gesture: "1",
    disposition: "duplicate",
    status: "runtime-tested",
    behaviorSummary: "Switch to day layout",
    reason:
      "This entry maps to an existing local behavior row exercised by the named browser case.",
    duplicateTarget: "day-view digit",
    browserTestCase:
      "exercises reachable shortcut behaviors with synthetic calendar state",
  },
  {
    id: "inventory-row-026",
    gesture: "?",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Focus search in an already-open command menu",
    reason:
      "The already-open search-focus path is not covered by a focused browser case.",
  },
  {
    id: "inventory-row-027",
    gesture: "?",
    disposition: "duplicate",
    status: "runtime-tested",
    behaviorSummary: "Open keyboard help",
    reason:
      "This entry maps to an existing local behavior row exercised by the named browser case.",
    duplicateTarget: "help key",
    browserTestCase:
      "exercises reachable shortcut behaviors with synthetic calendar state",
  },
  {
    id: "inventory-row-028",
    gesture: "ArrowDown",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-029",
    gesture: "ArrowDown",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-030",
    gesture: "ArrowDown",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-031",
    gesture: "ArrowDown",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-032",
    gesture: "ArrowDown",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-033",
    gesture: "ArrowDown",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-034",
    gesture: "ArrowDown",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-035",
    gesture: "ArrowDown",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-036",
    gesture: "ArrowDown",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-037",
    gesture: "ArrowDown",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-038",
    gesture: "ArrowDown",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-039",
    gesture: "ArrowDown",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-040",
    gesture: "ArrowDown",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-041",
    gesture: "ArrowDown",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-042",
    gesture: "ArrowDown",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-043",
    gesture: "ArrowDown",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-044",
    gesture: "ArrowDown",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-045",
    gesture: "ArrowDown",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-046",
    gesture: "ArrowDown",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-047",
    gesture: "ArrowDown",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-048",
    gesture: "ArrowDown",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-049",
    gesture: "ArrowDown",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-050",
    gesture: "ArrowDown",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Move to the next available booking time",
    reason: "The focused booking fixture has not exercised this key path.",
  },
  {
    id: "inventory-row-051",
    gesture: "ArrowDown",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-052",
    gesture: "ArrowDown",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified calendar state response",
    reason:
      "The focused browser cases do not assert the resulting calendar state for this key.",
  },
  {
    id: "inventory-row-053",
    gesture: "ArrowLeft",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-054",
    gesture: "ArrowLeft",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-055",
    gesture: "ArrowLeft",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-056",
    gesture: "ArrowLeft",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-057",
    gesture: "ArrowLeft",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-058",
    gesture: "ArrowLeft",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified calendar state response",
    reason:
      "The focused browser cases do not assert the resulting calendar state for this key.",
  },
  {
    id: "inventory-row-059",
    gesture: "ArrowLeft",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified calendar state response",
    reason:
      "The focused browser cases do not assert the resulting calendar state for this key.",
  },
  {
    id: "inventory-row-060",
    gesture: "ArrowLeft",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified calendar state response",
    reason:
      "The focused browser cases do not assert the resulting calendar state for this key.",
  },
  {
    id: "inventory-row-061",
    gesture: "ArrowLeft",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified calendar state response",
    reason:
      "The focused browser cases do not assert the resulting calendar state for this key.",
  },
  {
    id: "inventory-row-062",
    gesture: "ArrowLeft",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified calendar state response",
    reason:
      "The focused browser cases do not assert the resulting calendar state for this key.",
  },
  {
    id: "inventory-row-063",
    gesture: "ArrowRight",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-064",
    gesture: "ArrowRight",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-065",
    gesture: "ArrowRight",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-066",
    gesture: "ArrowRight",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-067",
    gesture: "ArrowRight",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified calendar state response",
    reason:
      "The focused browser cases do not assert the resulting calendar state for this key.",
  },
  {
    id: "inventory-row-068",
    gesture: "ArrowRight",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified calendar state response",
    reason:
      "The focused browser cases do not assert the resulting calendar state for this key.",
  },
  {
    id: "inventory-row-069",
    gesture: "ArrowRight",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified calendar state response",
    reason:
      "The focused browser cases do not assert the resulting calendar state for this key.",
  },
  {
    id: "inventory-row-070",
    gesture: "ArrowRight",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified calendar state response",
    reason:
      "The focused browser cases do not assert the resulting calendar state for this key.",
  },
  {
    id: "inventory-row-071",
    gesture: "ArrowUp",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-072",
    gesture: "ArrowUp",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-073",
    gesture: "ArrowUp",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-074",
    gesture: "ArrowUp",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-075",
    gesture: "ArrowUp",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-076",
    gesture: "ArrowUp",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-077",
    gesture: "ArrowUp",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-078",
    gesture: "ArrowUp",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-079",
    gesture: "ArrowUp",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-080",
    gesture: "ArrowUp",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-081",
    gesture: "ArrowUp",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-082",
    gesture: "ArrowUp",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-083",
    gesture: "ArrowUp",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-084",
    gesture: "ArrowUp",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-085",
    gesture: "ArrowUp",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-086",
    gesture: "ArrowUp",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-087",
    gesture: "ArrowUp",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-088",
    gesture: "ArrowUp",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-089",
    gesture: "ArrowUp",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-090",
    gesture: "ArrowUp",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-091",
    gesture: "ArrowUp",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Move to the previous available booking time",
    reason: "The focused booking fixture has not exercised this key path.",
  },
  {
    id: "inventory-row-092",
    gesture: "ArrowUp",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-093",
    gesture: "ArrowUp",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified calendar state response",
    reason:
      "The focused browser cases do not assert the resulting calendar state for this key.",
  },
  {
    id: "inventory-row-094",
    gesture: "Backspace",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-095",
    gesture: "Backspace",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-096",
    gesture: "Backspace",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-097",
    gesture: "Backspace",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-098",
    gesture: "Backspace",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified calendar state response",
    reason:
      "The focused browser cases do not assert the resulting calendar state for this key.",
  },
  {
    id: "inventory-row-099",
    gesture: "Delete",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-100",
    gesture: "E",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Dependency or runtime key handling",
    reason:
      "This behavior belongs to dependency or runtime input handling, not a calendar command.",
  },
  {
    id: "inventory-row-101",
    gesture: "End",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-102",
    gesture: "End",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-103",
    gesture: "End",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-104",
    gesture: "End",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-105",
    gesture: "End",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified calendar state response",
    reason:
      "The focused browser cases do not assert the resulting calendar state for this key.",
  },
  {
    id: "inventory-row-106",
    gesture: "Enter",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-107",
    gesture: "Enter",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-108",
    gesture: "Enter",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-109",
    gesture: "Enter",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-110",
    gesture: "Enter",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-111",
    gesture: "Enter",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-112",
    gesture: "Enter",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-113",
    gesture: "Enter",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-114",
    gesture: "Enter",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-115",
    gesture: "Enter",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-116",
    gesture: "Enter",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-117",
    gesture: "Enter",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-118",
    gesture: "Enter",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-119",
    gesture: "Enter",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-120",
    gesture: "Enter",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-121",
    gesture: "Enter",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-122",
    gesture: "Enter",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-123",
    gesture: "Enter",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-124",
    gesture: "Enter",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-125",
    gesture: "Enter",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-126",
    gesture: "Enter",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-127",
    gesture: "Enter",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-128",
    gesture: "Enter",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-129",
    gesture: "Enter",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-130",
    gesture: "Enter",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-131",
    gesture: "Enter",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-132",
    gesture: "Enter",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-133",
    gesture: "Enter",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-134",
    gesture: "Enter",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-135",
    gesture: "Enter",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-136",
    gesture: "Enter",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-137",
    gesture: "Enter",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-138",
    gesture: "Enter",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-139",
    gesture: "Enter",
    disposition: "duplicate",
    status: "runtime-tested",
    behaviorSummary: "Select the active booking time",
    reason:
      "This booking interaction is exercised by its focused synthetic browser case.",
    duplicateTarget: "booking-time confirmation",
    browserTestCase: "Enter selects the focused public booking time",
  },
  {
    id: "inventory-row-140",
    gesture: "Enter",
    disposition: "duplicate",
    status: "runtime-tested",
    behaviorSummary: "Submit a booking request from the email field",
    reason:
      "This booking interaction is exercised by its focused synthetic browser case.",
    duplicateTarget: "booking-details submission",
    browserTestCase: "Enter in guest email submits the booking request",
  },
  {
    id: "inventory-row-141",
    gesture: "Enter",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-142",
    gesture: "Enter",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Dependency or runtime key handling",
    reason:
      "This behavior belongs to dependency or runtime input handling, not a calendar command.",
  },
  {
    id: "inventory-row-143",
    gesture: "Enter",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified calendar state response",
    reason:
      "The focused browser cases do not assert the resulting calendar state for this key.",
  },
  {
    id: "inventory-row-144",
    gesture: "Enter",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified calendar state response",
    reason:
      "The focused browser cases do not assert the resulting calendar state for this key.",
  },
  {
    id: "inventory-row-145",
    gesture: "Enter",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified calendar state response",
    reason:
      "The focused browser cases do not assert the resulting calendar state for this key.",
  },
  {
    id: "inventory-row-146",
    gesture: "Enter",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified calendar state response",
    reason:
      "The focused browser cases do not assert the resulting calendar state for this key.",
  },
  {
    id: "inventory-row-147",
    gesture: "Enter",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified calendar state response",
    reason:
      "The focused browser cases do not assert the resulting calendar state for this key.",
  },
  {
    id: "inventory-row-148",
    gesture: "Escape",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-149",
    gesture: "Escape",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-150",
    gesture: "Escape",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-151",
    gesture: "Escape",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-152",
    gesture: "Escape",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-153",
    gesture: "Escape",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-154",
    gesture: "Escape",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-155",
    gesture: "Escape",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-156",
    gesture: "Escape",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-157",
    gesture: "Escape",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-158",
    gesture: "Escape",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-159",
    gesture: "Escape",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-160",
    gesture: "Escape",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-161",
    gesture: "Escape",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-162",
    gesture: "Escape",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-163",
    gesture: "Escape",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-164",
    gesture: "Escape",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-165",
    gesture: "Escape",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-166",
    gesture: "Escape",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-167",
    gesture: "Escape",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-168",
    gesture: "Escape",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-169",
    gesture: "Escape",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-170",
    gesture: "Escape",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-171",
    gesture: "Escape",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-172",
    gesture: "Escape",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-173",
    gesture: "Escape",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-174",
    gesture: "Escape",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Blur the active booking input",
    reason: "The focused booking fixture has not exercised this key path.",
  },
  {
    id: "inventory-row-175",
    gesture: "Escape",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-176",
    gesture: "Escape",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Dependency or runtime key handling",
    reason:
      "This behavior belongs to dependency or runtime input handling, not a calendar command.",
  },
  {
    id: "inventory-row-177",
    gesture: "Escape",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified calendar state response",
    reason:
      "The focused browser cases do not assert the resulting calendar state for this key.",
  },
  {
    id: "inventory-row-178",
    gesture: "Escape",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified calendar state response",
    reason:
      "The focused browser cases do not assert the resulting calendar state for this key.",
  },
  {
    id: "inventory-row-179",
    gesture: "Escape",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified calendar state response",
    reason:
      "The focused browser cases do not assert the resulting calendar state for this key.",
  },
  {
    id: "inventory-row-180",
    gesture: "Escape",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified calendar state response",
    reason:
      "The focused browser cases do not assert the resulting calendar state for this key.",
  },
  {
    id: "inventory-row-181",
    gesture: "Escape",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified calendar state response",
    reason:
      "The focused browser cases do not assert the resulting calendar state for this key.",
  },
  {
    id: "inventory-row-182",
    gesture: "Escape",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified calendar state response",
    reason:
      "The focused browser cases do not assert the resulting calendar state for this key.",
  },
  {
    id: "inventory-row-183",
    gesture: "Escape",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified calendar state response",
    reason:
      "The focused browser cases do not assert the resulting calendar state for this key.",
  },
  {
    id: "inventory-row-184",
    gesture: "H",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Dependency or runtime key handling",
    reason:
      "This behavior belongs to dependency or runtime input handling, not a calendar command.",
  },
  {
    id: "inventory-row-185",
    gesture: "Home",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-186",
    gesture: "Home",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-187",
    gesture: "Home",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-188",
    gesture: "Home",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-189",
    gesture: "Home",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified calendar state response",
    reason:
      "The focused browser cases do not assert the resulting calendar state for this key.",
  },
  {
    id: "inventory-row-190",
    gesture: "L",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Dependency or runtime key handling",
    reason:
      "This behavior belongs to dependency or runtime input handling, not a calendar command.",
  },
  {
    id: "inventory-row-191",
    gesture: "M",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Dependency or runtime key handling",
    reason:
      "This behavior belongs to dependency or runtime input handling, not a calendar command.",
  },
  {
    id: "inventory-row-192",
    gesture: "O",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Open a command in another calendar area",
    reason:
      "This command belongs to a separate calendar area, outside the global shortcut behaviors covered here.",
  },
  {
    id: "inventory-row-193",
    gesture: "PageDown",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-194",
    gesture: "PageUp",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-195",
    gesture: "S",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Dependency or runtime key handling",
    reason:
      "This behavior belongs to dependency or runtime input handling, not a calendar command.",
  },
  {
    id: "inventory-row-196",
    gesture: "Shift+M",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified key or displayed shortcut value",
    reason: "A key literal alone does not establish a dispatched action.",
  },
  {
    id: "inventory-row-197",
    gesture: "Shift+N",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified key or displayed shortcut value",
    reason: "A key literal alone does not establish a dispatched action.",
  },
  {
    id: "inventory-row-198",
    gesture: "Shift+Y",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified key or displayed shortcut value",
    reason: "A key literal alone does not establish a dispatched action.",
  },
  {
    id: "inventory-row-199",
    gesture: "Space",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified calendar state response",
    reason:
      "The focused browser cases do not assert the resulting calendar state for this key.",
  },
  {
    id: "inventory-row-200",
    gesture: "Tab",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-201",
    gesture: "Tab",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-202",
    gesture: "Tab",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-203",
    gesture: "Tab",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-204",
    gesture: "Tab",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-205",
    gesture: "Tab",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-206",
    gesture: "Tab",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-207",
    gesture: "Tab",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-208",
    gesture: "Tab",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified calendar state response",
    reason:
      "The focused browser cases do not assert the resulting calendar state for this key.",
  },
  {
    id: "inventory-row-209",
    gesture: "W",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Dependency or runtime key handling",
    reason:
      "This behavior belongs to dependency or runtime input handling, not a calendar command.",
  },
  {
    id: "inventory-row-210",
    gesture: "[",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Account sign-in form interaction",
    reason:
      "This interaction belongs to account sign-in controls, outside calendar commands.",
  },
  {
    id: "inventory-row-211",
    gesture: "]",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Account sign-in form interaction",
    reason:
      "This interaction belongs to account sign-in controls, outside calendar commands.",
  },
  {
    id: "inventory-row-212",
    gesture: "`",
    disposition: "duplicate",
    status: "runtime-tested",
    behaviorSummary: "Toggle calendar navigation sidebar",
    reason:
      "This entry maps to an existing local behavior row exercised by the named browser case.",
    duplicateTarget: "sidebar toggle key",
    browserTestCase:
      "exercises reachable shortcut behaviors with synthetic calendar state",
  },
  {
    id: "inventory-row-213",
    gesture: "alt+mod+.",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified local keyboard response",
    reason:
      "The extracted callback does not identify a user-visible action, and no focused browser case verifies it.",
  },
  {
    id: "inventory-row-214",
    gesture: "alt+mod+.",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified key or displayed shortcut value",
    reason: "A key literal alone does not establish a dispatched action.",
  },
  {
    id: "inventory-row-215",
    gesture: "alt+mod+.",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified local keyboard response",
    reason:
      "The extracted callback does not identify a user-visible action, and no focused browser case verifies it.",
  },
  {
    id: "inventory-row-216",
    gesture: "alt+mod+.",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shortcut display metadata",
    reason:
      "Display metadata alone does not establish a dispatched keyboard action.",
  },
  {
    id: "inventory-row-217",
    gesture: "c",
    disposition: "duplicate",
    status: "runtime-tested",
    behaviorSummary: "Open a new event draft",
    reason:
      "This entry maps to an existing local behavior row exercised by the named browser case.",
    duplicateTarget: "new-event key",
    browserTestCase:
      "exercises reachable shortcut behaviors with synthetic calendar state",
  },
  {
    id: "inventory-row-218",
    gesture: "c",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Dependency or runtime key handling",
    reason:
      "This behavior belongs to dependency or runtime input handling, not a calendar command.",
  },
  {
    id: "inventory-row-219",
    gesture: "control+command+j",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Native desktop menu shortcut",
    reason:
      "This accelerator is handled by the native desktop menu and is outside the browser app surface.",
  },
  {
    id: "inventory-row-220",
    gesture: "control+command+k",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Native desktop menu shortcut",
    reason:
      "This accelerator is handled by the native desktop menu and is outside the browser app surface.",
  },
  {
    id: "inventory-row-221",
    gesture: "ctrl+alt+j",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Native desktop menu shortcut",
    reason:
      "This accelerator is handled by the native desktop menu and is outside the browser app surface.",
  },
  {
    id: "inventory-row-222",
    gesture: "ctrl+alt+k",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Native desktop menu shortcut",
    reason:
      "This accelerator is handled by the native desktop menu and is outside the browser app surface.",
  },
  {
    id: "inventory-row-223",
    gesture: "ctrl+r",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Source-only refresh binding",
    reason:
      "This hidden refresh binding is not part of the user-facing calendar shortcut surface.",
  },
  {
    id: "inventory-row-224",
    gesture: "d",
    disposition: "duplicate",
    status: "runtime-tested",
    behaviorSummary: "Switch to day layout",
    reason:
      "This entry maps to an existing local behavior row exercised by the named browser case.",
    duplicateTarget: "day-view letter",
    browserTestCase:
      "exercises reachable shortcut behaviors with synthetic calendar state",
  },
  {
    id: "inventory-row-225",
    gesture: "d",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Dependency or runtime key handling",
    reason:
      "This behavior belongs to dependency or runtime input handling, not a calendar command.",
  },
  {
    id: "inventory-row-226",
    gesture: "f",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Focus search in an already-open command menu",
    reason:
      "The already-open search-focus path is not covered by a focused browser case.",
  },
  {
    id: "inventory-row-227",
    gesture: "f",
    disposition: "unsupported",
    status: "unsupported",
    behaviorSummary: "Open a teammate meeting",
    reason:
      "The current browser surface does not provide this target-dependent action.",
  },
  {
    id: "inventory-row-228",
    gesture: "h",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Dependency or runtime key handling",
    reason:
      "This behavior belongs to dependency or runtime input handling, not a calendar command.",
  },
  {
    id: "inventory-row-229",
    gesture: "j",
    disposition: "duplicate",
    status: "runtime-tested",
    behaviorSummary: "Move to the next period",
    reason:
      "This entry maps to an existing local behavior row exercised by the named browser case.",
    duplicateTarget: "next-period key",
    browserTestCase:
      "exercises reachable shortcut behaviors with synthetic calendar state",
  },
  {
    id: "inventory-row-230",
    gesture: "k",
    disposition: "duplicate",
    status: "runtime-tested",
    behaviorSummary: "Move to the previous period",
    reason:
      "This entry maps to an existing local behavior row exercised by the named browser case.",
    duplicateTarget: "previous-period key",
    browserTestCase:
      "exercises reachable shortcut behaviors with synthetic calendar state",
  },
  {
    id: "inventory-row-231",
    gesture: "k",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Dependency or runtime key handling",
    reason:
      "This behavior belongs to dependency or runtime input handling, not a calendar command.",
  },
  {
    id: "inventory-row-232",
    gesture: "m",
    disposition: "duplicate",
    status: "runtime-tested",
    behaviorSummary: "Switch to month layout",
    reason:
      "This entry maps to an existing local behavior row exercised by the named browser case.",
    duplicateTarget: "month-view letter",
    browserTestCase:
      "exercises reachable shortcut behaviors with synthetic calendar state",
  },
  {
    id: "inventory-row-233",
    gesture: "m",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Dependency or runtime key handling",
    reason:
      "This behavior belongs to dependency or runtime input handling, not a calendar command.",
  },
  {
    id: "inventory-row-234",
    gesture: "mod + a",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified local keyboard response",
    reason:
      "The extracted callback does not identify a user-visible action, and no focused browser case verifies it.",
  },
  {
    id: "inventory-row-235",
    gesture: "mod + a",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Select all visible calendar items",
    reason:
      "The local browser coverage does not exercise this command from its key binding.",
  },
  {
    id: "inventory-row-236",
    gesture: "mod + c",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Copy the selected event",
    reason:
      "The local browser coverage does not exercise this command from its key binding.",
  },
  {
    id: "inventory-row-237",
    gesture: "mod + d",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Duplicate the selected event",
    reason:
      "The local browser coverage does not exercise this command from its key binding.",
  },
  {
    id: "inventory-row-238",
    gesture: "mod + v",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Paste a copied event",
    reason:
      "The local browser coverage does not exercise this command from its key binding.",
  },
  {
    id: "inventory-row-239",
    gesture: "mod + x",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Cut the selected event",
    reason:
      "The local browser coverage does not exercise this command from its key binding.",
  },
  {
    id: "inventory-row-240",
    gesture: "mod+,",
    disposition: "duplicate",
    status: "runtime-tested",
    behaviorSummary: "Open Calendar Settings with the platform shortcut",
    reason:
      "This extracted shortcut maps to the settings behavior exercised in the synthetic calendar browser fixture.",
    duplicateTarget: "settings chord",
    browserTestCase: "Meta+Comma opens Calendar Settings",
  },
  {
    id: "inventory-row-241",
    gesture: "mod+,",
    disposition: "duplicate",
    status: "runtime-tested",
    behaviorSummary: "Open Calendar Settings with the platform shortcut",
    reason:
      "This extracted shortcut maps to the settings behavior exercised in the synthetic calendar browser fixture.",
    duplicateTarget: "settings chord",
    browserTestCase: "Control+Comma opens Calendar Settings",
  },
  {
    id: "inventory-row-242",
    gesture: "mod+.",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified local keyboard response",
    reason:
      "The extracted callback does not identify a user-visible action, and no focused browser case verifies it.",
  },
  {
    id: "inventory-row-243",
    gesture: "mod+.",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified key or displayed shortcut value",
    reason: "A key literal alone does not establish a dispatched action.",
  },
  {
    id: "inventory-row-244",
    gesture: "mod+.",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified local keyboard response",
    reason:
      "The extracted callback does not identify a user-visible action, and no focused browser case verifies it.",
  },
  {
    id: "inventory-row-245",
    gesture: "mod+.",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shortcut display metadata",
    reason:
      "Display metadata alone does not establish a dispatched keyboard action.",
  },
  {
    id: "inventory-row-246",
    gesture: "mod+1",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified local keyboard response",
    reason:
      "The extracted callback does not identify a user-visible action, and no focused browser case verifies it.",
  },
  {
    id: "inventory-row-247",
    gesture: "mod+=",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified local keyboard response",
    reason:
      "The extracted callback does not identify a user-visible action, and no focused browser case verifies it.",
  },
  {
    id: "inventory-row-248",
    gesture: "mod+\\",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified local keyboard response",
    reason:
      "The extracted callback does not identify a user-visible action, and no focused browser case verifies it.",
  },
  {
    id: "inventory-row-249",
    gesture: "mod+\\",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified key or displayed shortcut value",
    reason: "A key literal alone does not establish a dispatched action.",
  },
  {
    id: "inventory-row-250",
    gesture: "mod+a",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified local keyboard response",
    reason:
      "The extracted callback does not identify a user-visible action, and no focused browser case verifies it.",
  },
  {
    id: "inventory-row-251",
    gesture: "mod+backspace",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified local keyboard response",
    reason:
      "The extracted callback does not identify a user-visible action, and no focused browser case verifies it.",
  },
  {
    id: "inventory-row-252",
    gesture: "mod+c",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified local keyboard response",
    reason:
      "The extracted callback does not identify a user-visible action, and no focused browser case verifies it.",
  },
  {
    id: "inventory-row-253",
    gesture: "mod+c",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shortcut display metadata",
    reason:
      "Display metadata alone does not establish a dispatched keyboard action.",
  },
  {
    id: "inventory-row-254",
    gesture: "mod+d",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shortcut display metadata",
    reason:
      "Display metadata alone does not establish a dispatched keyboard action.",
  },
  {
    id: "inventory-row-255",
    gesture: "mod+d",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified local keyboard response",
    reason:
      "The extracted callback does not identify a user-visible action, and no focused browser case verifies it.",
  },
  {
    id: "inventory-row-256",
    gesture: "mod+del",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified local keyboard response",
    reason:
      "The extracted callback does not identify a user-visible action, and no focused browser case verifies it.",
  },
  {
    id: "inventory-row-257",
    gesture: "mod+delete",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified local keyboard response",
    reason:
      "The extracted callback does not identify a user-visible action, and no focused browser case verifies it.",
  },
  {
    id: "inventory-row-258",
    gesture: "mod+delete",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shortcut display metadata",
    reason:
      "Display metadata alone does not establish a dispatched keyboard action.",
  },
  {
    id: "inventory-row-259",
    gesture: "mod+f",
    disposition: "duplicate",
    status: "runtime-tested",
    behaviorSummary: "Open event search with the platform Find shortcut",
    reason:
      "This extracted shortcut maps to the search behavior exercised in the synthetic calendar browser fixture.",
    duplicateTarget: "platform Find chord",
    browserTestCase: "Meta+F and Control+F open event search",
  },
  {
    id: "inventory-row-260",
    gesture: "mod+f",
    disposition: "duplicate",
    status: "runtime-tested",
    behaviorSummary: "Open event search with the platform Find shortcut",
    reason:
      "This extracted shortcut maps to the search behavior exercised in the synthetic calendar browser fixture.",
    duplicateTarget: "platform Find chord",
    browserTestCase: "Meta+F and Control+F open event search",
  },
  {
    id: "inventory-row-261",
    gesture: "mod+h",
    disposition: "unsupported",
    status: "unsupported",
    behaviorSummary: "Use a host-level hide command",
    reason:
      "The current browser surface does not expose host-level keyboard integration.",
  },
  {
    id: "inventory-row-262",
    gesture: "mod+j",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified local keyboard response",
    reason:
      "The extracted callback does not identify a user-visible action, and no focused browser case verifies it.",
  },
  {
    id: "inventory-row-263",
    gesture: "mod+j",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Open the selected event meeting",
    reason:
      "The local browser coverage does not exercise this command from its key binding.",
  },
  {
    id: "inventory-row-264",
    gesture: "mod+j",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified local keyboard response",
    reason:
      "The extracted callback does not identify a user-visible action, and no focused browser case verifies it.",
  },
  {
    id: "inventory-row-265",
    gesture: "mod+j",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified key or displayed shortcut value",
    reason: "A key literal alone does not establish a dispatched action.",
  },
  {
    id: "inventory-row-266",
    gesture: "mod+k",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified local keyboard response",
    reason:
      "The extracted callback does not identify a user-visible action, and no focused browser case verifies it.",
  },
  {
    id: "inventory-row-267",
    gesture: "mod+k",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shortcut display metadata",
    reason:
      "Display metadata alone does not establish a dispatched keyboard action.",
  },
  {
    id: "inventory-row-268",
    gesture: "mod+k",
    disposition: "duplicate",
    status: "runtime-tested",
    behaviorSummary: "Opens the command menu",
    reason:
      "This registered command-menu shortcut maps to the tested app command.",
    duplicateTarget: "command-menu chord",
    browserTestCase: "Meta+K and Control+K open the command menu",
  },
  {
    id: "inventory-row-269",
    gesture: "mod+k",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified key or displayed shortcut value",
    reason: "A key literal alone does not establish a dispatched action.",
  },
  {
    id: "inventory-row-270",
    gesture: "mod+k",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified key or displayed shortcut value",
    reason: "A key literal alone does not establish a dispatched action.",
  },
  {
    id: "inventory-row-271",
    gesture: "mod+n",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified local keyboard response",
    reason:
      "The extracted callback does not identify a user-visible action, and no focused browser case verifies it.",
  },
  {
    id: "inventory-row-272",
    gesture: "mod+n",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified key or displayed shortcut value",
    reason: "A key literal alone does not establish a dispatched action.",
  },
  {
    id: "inventory-row-273",
    gesture: "mod+n",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified local keyboard response",
    reason:
      "The extracted callback does not identify a user-visible action, and no focused browser case verifies it.",
  },
  {
    id: "inventory-row-274",
    gesture: "mod+n",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified key or displayed shortcut value",
    reason: "A key literal alone does not establish a dispatched action.",
  },
  {
    id: "inventory-row-275",
    gesture: "mod+return",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified key or displayed shortcut value",
    reason: "A key literal alone does not establish a dispatched action.",
  },
  {
    id: "inventory-row-276",
    gesture: "mod+return",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified local keyboard response",
    reason:
      "The extracted callback does not identify a user-visible action, and no focused browser case verifies it.",
  },
  {
    id: "inventory-row-277",
    gesture: "mod+return",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shortcut display metadata",
    reason:
      "Display metadata alone does not establish a dispatched keyboard action.",
  },
  {
    id: "inventory-row-278",
    gesture: "mod+shift+\\",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified local keyboard response",
    reason:
      "The extracted callback does not identify a user-visible action, and no focused browser case verifies it.",
  },
  {
    id: "inventory-row-279",
    gesture: "mod+v",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified local keyboard response",
    reason:
      "The extracted callback does not identify a user-visible action, and no focused browser case verifies it.",
  },
  {
    id: "inventory-row-280",
    gesture: "mod+v",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shortcut display metadata",
    reason:
      "Display metadata alone does not establish a dispatched keyboard action.",
  },
  {
    id: "inventory-row-281",
    gesture: "mod+x",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified local keyboard response",
    reason:
      "The extracted callback does not identify a user-visible action, and no focused browser case verifies it.",
  },
  {
    id: "inventory-row-282",
    gesture: "mod+x",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shortcut display metadata",
    reason:
      "Display metadata alone does not establish a dispatched keyboard action.",
  },
  {
    id: "inventory-row-283",
    gesture: "mod+z",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified local keyboard response",
    reason:
      "The extracted callback does not identify a user-visible action, and no focused browser case verifies it.",
  },
  {
    id: "inventory-row-284",
    gesture: "o",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Dependency or runtime key handling",
    reason:
      "This behavior belongs to dependency or runtime input handling, not a calendar command.",
  },
  {
    id: "inventory-row-285",
    gesture: "option+t",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified local keyboard response",
    reason:
      "The extracted callback does not identify a user-visible action, and no focused browser case verifies it.",
  },
  {
    id: "inventory-row-286",
    gesture: "option+t",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified local keyboard response",
    reason:
      "The extracted callback does not identify a user-visible action, and no focused browser case verifies it.",
  },
  {
    id: "inventory-row-287",
    gesture: "option+t",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified key or displayed shortcut value",
    reason: "A key literal alone does not establish a dispatched action.",
  },
  {
    id: "inventory-row-288",
    gesture: "option+t",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified key or displayed shortcut value",
    reason: "A key literal alone does not establish a dispatched action.",
  },
  {
    id: "inventory-row-289",
    gesture: "option+t",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified key or displayed shortcut value",
    reason: "A key literal alone does not establish a dispatched action.",
  },
  {
    id: "inventory-row-290",
    gesture: "option+t",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified key or displayed shortcut value",
    reason: "A key literal alone does not establish a dispatched action.",
  },
  {
    id: "inventory-row-291",
    gesture: "option+t",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified local keyboard response",
    reason:
      "The extracted callback does not identify a user-visible action, and no focused browser case verifies it.",
  },
  {
    id: "inventory-row-292",
    gesture: "p",
    disposition: "unsupported",
    status: "unsupported",
    behaviorSummary: "Show a teammate calendar",
    reason:
      "The current browser surface does not provide this target-dependent action.",
  },
  {
    id: "inventory-row-293",
    gesture: "q",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Dependency or runtime key handling",
    reason:
      "This behavior belongs to dependency or runtime input handling, not a calendar command.",
  },
  {
    id: "inventory-row-294",
    gesture: "s",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shared assistant input interaction",
    reason: "This key handling belongs to the shared assistant input surface.",
  },
  {
    id: "inventory-row-295",
    gesture: "s",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Open one-off scheduling setup",
    reason:
      "The focused route test did not reach the intended calendar surface, so this key behavior remains unverified.",
  },
  {
    id: "inventory-row-296",
    gesture: "s",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Run an unclassified command bound to S",
    reason:
      "The command is associated with this key, but its action remains unidentified and unverified.",
  },
  {
    id: "inventory-row-297",
    gesture: "s",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Dependency or runtime key handling",
    reason:
      "This behavior belongs to dependency or runtime input handling, not a calendar command.",
  },
  {
    id: "inventory-row-298",
    gesture: "shift + mod + ,",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Reduce calendar grid density",
    reason:
      "The local browser coverage does not exercise this command from its key binding.",
  },
  {
    id: "inventory-row-299",
    gesture: "shift + mod + .",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Increase calendar grid density",
    reason:
      "The local browser coverage does not exercise this command from its key binding.",
  },
  {
    id: "inventory-row-300",
    gesture: "shift + mod + 0",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Restore default calendar grid density",
    reason:
      "The local browser coverage does not exercise this command from its key binding.",
  },
  {
    id: "inventory-row-301",
    gesture: "shift + mod + D",
    disposition: "duplicate",
    status: "runtime-tested",
    behaviorSummary: "Toggle declined events",
    reason:
      "This entry maps to an existing local behavior row exercised by the named browser case.",
    duplicateTarget: "declined-events chord",
    browserTestCase:
      "exercises reachable shortcut behaviors with synthetic calendar state",
  },
  {
    id: "inventory-row-302",
    gesture: "shift + mod + E",
    disposition: "duplicate",
    status: "runtime-tested",
    behaviorSummary: "Toggle weekend columns",
    reason:
      "This entry maps to an existing local behavior row exercised by the named browser case.",
    duplicateTarget: "weekend-columns chord",
    browserTestCase:
      "exercises reachable shortcut behaviors with synthetic calendar state",
  },
  {
    id: "inventory-row-303",
    gesture: "shift + mod + a",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Toggle the all-day lane",
    reason:
      "The local browser coverage does not exercise this command from its key binding.",
  },
  {
    id: "inventory-row-304",
    gesture: "shift+mod+,",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified local keyboard response",
    reason:
      "The extracted callback does not identify a user-visible action, and no focused browser case verifies it.",
  },
  {
    id: "inventory-row-305",
    gesture: "shift+mod+,",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shortcut display metadata",
    reason:
      "Display metadata alone does not establish a dispatched keyboard action.",
  },
  {
    id: "inventory-row-306",
    gesture: "shift+mod+,",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified local keyboard response",
    reason:
      "The extracted callback does not identify a user-visible action, and no focused browser case verifies it.",
  },
  {
    id: "inventory-row-307",
    gesture: "shift+mod+.",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified local keyboard response",
    reason:
      "The extracted callback does not identify a user-visible action, and no focused browser case verifies it.",
  },
  {
    id: "inventory-row-308",
    gesture: "shift+mod+.",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shortcut display metadata",
    reason:
      "Display metadata alone does not establish a dispatched keyboard action.",
  },
  {
    id: "inventory-row-309",
    gesture: "shift+mod+.",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified local keyboard response",
    reason:
      "The extracted callback does not identify a user-visible action, and no focused browser case verifies it.",
  },
  {
    id: "inventory-row-310",
    gesture: "shift+mod+0",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified local keyboard response",
    reason:
      "The extracted callback does not identify a user-visible action, and no focused browser case verifies it.",
  },
  {
    id: "inventory-row-311",
    gesture: "shift+mod+0",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shortcut display metadata",
    reason:
      "Display metadata alone does not establish a dispatched keyboard action.",
  },
  {
    id: "inventory-row-312",
    gesture: "shift+mod+0",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified local keyboard response",
    reason:
      "The extracted callback does not identify a user-visible action, and no focused browser case verifies it.",
  },
  {
    id: "inventory-row-313",
    gesture: "shift+mod+a",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified local keyboard response",
    reason:
      "The extracted callback does not identify a user-visible action, and no focused browser case verifies it.",
  },
  {
    id: "inventory-row-314",
    gesture: "shift+mod+a",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified local keyboard response",
    reason:
      "The extracted callback does not identify a user-visible action, and no focused browser case verifies it.",
  },
  {
    id: "inventory-row-315",
    gesture: "shift+mod+backspace",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified local keyboard response",
    reason:
      "The extracted callback does not identify a user-visible action, and no focused browser case verifies it.",
  },
  {
    id: "inventory-row-316",
    gesture: "shift+mod+d",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified local keyboard response",
    reason:
      "The extracted callback does not identify a user-visible action, and no focused browser case verifies it.",
  },
  {
    id: "inventory-row-317",
    gesture: "shift+mod+d",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified local keyboard response",
    reason:
      "The extracted callback does not identify a user-visible action, and no focused browser case verifies it.",
  },
  {
    id: "inventory-row-318",
    gesture: "shift+mod+del",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified local keyboard response",
    reason:
      "The extracted callback does not identify a user-visible action, and no focused browser case verifies it.",
  },
  {
    id: "inventory-row-319",
    gesture: "shift+mod+delete",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified local keyboard response",
    reason:
      "The extracted callback does not identify a user-visible action, and no focused browser case verifies it.",
  },
  {
    id: "inventory-row-320",
    gesture: "shift+mod+delete",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Shortcut display metadata",
    reason:
      "Display metadata alone does not establish a dispatched keyboard action.",
  },
  {
    id: "inventory-row-321",
    gesture: "shift+mod+e",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified local keyboard response",
    reason:
      "The extracted callback does not identify a user-visible action, and no focused browser case verifies it.",
  },
  {
    id: "inventory-row-322",
    gesture: "shift+mod+e",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified local keyboard response",
    reason:
      "The extracted callback does not identify a user-visible action, and no focused browser case verifies it.",
  },
  {
    id: "inventory-row-323",
    gesture: "shift+mod+l",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified local keyboard response",
    reason:
      "The extracted callback does not identify a user-visible action, and no focused browser case verifies it.",
  },
  {
    id: "inventory-row-324",
    gesture: "shift+mod+l",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified key or displayed shortcut value",
    reason: "A key literal alone does not establish a dispatched action.",
  },
  {
    id: "inventory-row-325",
    gesture: "shift+mod+l",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified key or displayed shortcut value",
    reason: "A key literal alone does not establish a dispatched action.",
  },
  {
    id: "inventory-row-326",
    gesture: "shift+mod+l",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified key or displayed shortcut value",
    reason: "A key literal alone does not establish a dispatched action.",
  },
  {
    id: "inventory-row-327",
    gesture: "shift+mod+l",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified key or displayed shortcut value",
    reason: "A key literal alone does not establish a dispatched action.",
  },
  {
    id: "inventory-row-328",
    gesture: "shift+mod+l",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified local keyboard response",
    reason:
      "The extracted callback does not identify a user-visible action, and no focused browser case verifies it.",
  },
  {
    id: "inventory-row-329",
    gesture: "shift+mod+return",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified local keyboard response",
    reason:
      "The extracted callback does not identify a user-visible action, and no focused browser case verifies it.",
  },
  {
    id: "inventory-row-330",
    gesture: "shift+mod+return",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified local keyboard response",
    reason:
      "The extracted callback does not identify a user-visible action, and no focused browser case verifies it.",
  },
  {
    id: "inventory-row-331",
    gesture: "shift+n",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified local keyboard response",
    reason:
      "The extracted callback does not identify a user-visible action, and no focused browser case verifies it.",
  },
  {
    id: "inventory-row-332",
    gesture: "shift+tab",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified local keyboard response",
    reason:
      "The extracted callback does not identify a user-visible action, and no focused browser case verifies it.",
  },
  {
    id: "inventory-row-333",
    gesture: "shift-m",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified key or displayed shortcut value",
    reason: "A key literal alone does not establish a dispatched action.",
  },
  {
    id: "inventory-row-334",
    gesture: "shift-m",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified key or displayed shortcut value",
    reason: "A key literal alone does not establish a dispatched action.",
  },
  {
    id: "inventory-row-335",
    gesture: "shift-n",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified key or displayed shortcut value",
    reason: "A key literal alone does not establish a dispatched action.",
  },
  {
    id: "inventory-row-336",
    gesture: "shift-n",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified key or displayed shortcut value",
    reason: "A key literal alone does not establish a dispatched action.",
  },
  {
    id: "inventory-row-337",
    gesture: "shift-y",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified key or displayed shortcut value",
    reason: "A key literal alone does not establish a dispatched action.",
  },
  {
    id: "inventory-row-338",
    gesture: "shift-y",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Unverified key or displayed shortcut value",
    reason: "A key literal alone does not establish a dispatched action.",
  },
  {
    id: "inventory-row-339",
    gesture: "w",
    disposition: "duplicate",
    status: "runtime-tested",
    behaviorSummary: "Switch to week layout",
    reason:
      "This entry maps to an existing local behavior row exercised by the named browser case.",
    duplicateTarget: "week-view letter",
    browserTestCase:
      "exercises reachable shortcut behaviors with synthetic calendar state",
  },
  {
    id: "inventory-row-340",
    gesture: "y",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Dependency or runtime key handling",
    reason:
      "This behavior belongs to dependency or runtime input handling, not a calendar command.",
  },
  {
    id: "inventory-row-341",
    gesture: "z",
    disposition: "candidate",
    status: "runtime-unverified",
    behaviorSummary: "Open time-zone navigation",
    reason:
      "The local browser coverage does not exercise this command from its key binding.",
  },
  {
    id: "inventory-row-342",
    gesture: "z",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Local control keyboard interaction",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-343",
    gesture: "ArrowDown",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Control-local ArrowDown movement",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-344",
    gesture: "ArrowUp",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Control-local ArrowUp movement",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-345",
    gesture: "Enter",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Control-local Enter activation",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
  {
    id: "inventory-row-346",
    gesture: "Escape",
    disposition: "internal",
    status: "internal",
    behaviorSummary: "Control-local Escape dismissal",
    reason:
      "This is a control-local interaction, not a global calendar shortcut.",
  },
];

export const keyboardCandidateCoverageRows: ShortcutBehaviorCandidate[] =
  keyboardCandidateLedger.map((row) => {
    const candidate = { candidate: row.id, gesture: row.gesture };

    if (row.disposition === "duplicate") {
      return {
        ...candidate,
        disposition: "duplicate",
        duplicateOf: row.duplicateTarget,
      };
    }

    if (row.disposition === "internal" || row.disposition === "unsupported") {
      return { ...candidate, disposition: row.disposition, reason: row.reason };
    }

    return {
      ...candidate,
      disposition: "visible",
      behavior: {
        intent: row.behaviorSummary,
        runtime: "runtime-unverified",
        reason: row.reason,
      },
    };
  });

export const commandMetadataCandidateRows: ShortcutBehaviorCandidate[] = [
  {
    candidate: "unresolved command metadata",
    disposition: "internal",
    reason: "The available labels do not establish an actionable command.",
  },
];
