export interface MailSplitPreset {
  id: string;
  name: string;
  description: string;
  query: string;
  calendarClassification?: true;
  category: MailSplitPresetCategory;
  roles: readonly MailSplitPresetRole[];
}

export type MailSplitPresetCategory = "general" | "calendar" | "work-tools";
export type MailSplitPresetRole =
  | "engineering"
  | "product"
  | "design"
  | "sales"
  | "operations";

export const MAIL_SPLIT_PRESET_CATEGORIES: readonly {
  id: "all" | MailSplitPresetCategory;
  label: string;
}[] = [
  { id: "all", label: "All" },
  { id: "general", label: "General" },
  { id: "calendar", label: "Calendar" },
  { id: "work-tools", label: "Work tools" },
];

export const MAIL_SPLIT_PRESET_ROLES: readonly {
  id: MailSplitPresetRole;
  label: string;
}[] = [
  { id: "engineering", label: "Engineering" },
  { id: "product", label: "Product" },
  { id: "design", label: "Design" },
  { id: "sales", label: "Sales" },
  { id: "operations", label: "Operations" },
];

const ALL_ROLES: readonly MailSplitPresetRole[] = [
  "engineering",
  "product",
  "design",
  "sales",
  "operations",
];

/**
 * The Split Inbox Library: presets that fill the New Split Inbox form. Each
 * query uses only the local split query grammar, so a preset can be saved
 * unchanged.
 */
export const MAIL_SPLIT_PRESETS: readonly MailSplitPreset[] = [
  {
    id: "important-other",
    name: "Important · Other",
    description: "Split your inbox into Important and Other",
    query: "is:important",
    category: "general",
    roles: ALL_ROLES,
  },
  {
    id: "vip",
    name: "VIP",
    description: "Never miss email from the people who matter most",
    query: "label:vip",
    category: "general",
    roles: ALL_ROLES,
  },
  {
    id: "starred",
    name: "Starred",
    description: "Everything you have starred in one place",
    query: "is:starred",
    category: "general",
    roles: ALL_ROLES,
  },
  {
    id: "reminders",
    name: "Reminders",
    description: "Threads you asked to be reminded about",
    query: "label:reminders",
    category: "general",
    roles: ALL_ROLES,
  },
  {
    id: "shared",
    name: "Shared",
    description: "Threads shared with you and your team",
    query: "label:shared",
    category: "general",
    roles: ALL_ROLES,
  },
  {
    id: "calendar",
    name: "Calendar",
    description: "Never miss an invitation again",
    query:
      "from:{notifications@calendly.com, calendar-notification@google.com} OR filename:ics",
    category: "calendar",
    roles: ALL_ROLES,
    calendarClassification: true,
  },
  {
    id: "asana",
    name: "Asana",
    description: "Collect Asana tasks and projects in this split.",
    query: "from:asana.com",
    category: "work-tools",
    roles: ["product", "operations"],
  },
  {
    id: "basecamp",
    name: "Basecamp",
    description: "Collect Basecamp to-dos and projects in this split.",
    query: "from:basecamp.com",
    category: "work-tools",
    roles: ["product", "operations"],
  },
  {
    id: "clickup",
    name: "ClickUp",
    description: "Stay on top of ClickUp notifications",
    query: "from:clickup.com",
    category: "work-tools",
    roles: ["product", "operations"],
  },
  {
    id: "github",
    name: "GitHub",
    description: "Collect GitHub PRs and comments in this split.",
    query: "from:github.com",
    category: "work-tools",
    roles: ["engineering"],
  },
  {
    id: "google-docs",
    name: "Google Docs",
    description: "Collect document and comment updates from Google Docs.",
    query: "from:docs.google.com",
    category: "work-tools",
    roles: ["product", "design", "operations"],
  },
  {
    id: "jira",
    name: "Jira",
    description: "Collect Jira tasks and projects in this split.",
    query: "from:atlassian.net OR from:jira.com",
    category: "work-tools",
    roles: ["engineering", "product"],
  },
  {
    id: "linear",
    name: "Linear",
    description: "Collect Linear tasks and projects in this split.",
    query: "from:linear.app",
    category: "work-tools",
    roles: ["engineering", "product"],
  },
  {
    id: "monday",
    name: "Monday",
    description: "Stay on top of Monday notifications",
    query: "from:monday.com",
    category: "work-tools",
    roles: ["operations", "sales"],
  },
  {
    id: "notion",
    name: "Notion",
    description: "Collect Notion pages and comments in this split.",
    query: "from:notion.so",
    category: "work-tools",
    roles: ["product", "design", "operations"],
  },
  {
    id: "onedrive",
    name: "OneDrive",
    description: "Stay on top of OneDrive notifications",
    query: "from:onedrive.com",
    category: "work-tools",
    roles: ["operations", "sales"],
  },
  {
    id: "sharepoint",
    name: "Sharepoint",
    description: "Stay on top of Sharepoint notifications",
    query: "from:sharepoint.com",
    category: "work-tools",
    roles: ["operations", "sales"],
  },
  {
    id: "trello",
    name: "Trello",
    description: "Collect Trello tasks and projects in this split.",
    query: "from:trello.com",
    category: "work-tools",
    roles: ["product", "design", "operations"],
  },
];

export function isMailSplitPresetName(name: string, templateId: string | null) {
  return MAIL_SPLIT_PRESETS.some(
    (preset) =>
      preset.id === templateId &&
      preset.name.toLowerCase() === name.trim().toLowerCase(),
  );
}

export function filterMailSplitPresets(
  presets: readonly MailSplitPreset[],
  search: string,
): MailSplitPreset[] {
  const needle = search.trim().toLowerCase();
  if (!needle) return [...presets];
  return presets.filter(
    (preset) =>
      preset.name.toLowerCase().includes(needle) ||
      preset.description.toLowerCase().includes(needle) ||
      preset.query.toLowerCase().includes(needle),
  );
}

export function filterMailSplitPresetsBy(
  presets: readonly MailSplitPreset[],
  filters: {
    search: string;
    category: "all" | MailSplitPresetCategory;
    role: MailSplitPresetRole | null;
  },
): MailSplitPreset[] {
  return filterMailSplitPresets(presets, filters.search).filter(
    (preset) =>
      (filters.category === "all" || preset.category === filters.category) &&
      (filters.role === null || preset.roles.includes(filters.role)),
  );
}
