// English editorial edition. A status describes the workflow, not how we checked it.
const adobe = "https://helpx.adobe.com/photoshop/desktop/";
const pinned =
  "https://github.com/storytold/photocraft/blob/3d66f4ef4448acd3ff969884df052d4b8cacf2f7";
export const project = pinned + "/README.md";
const psd =
  adobe +
  "save-and-export/export-files-to-different-formats/photoshop-file-formats-overview.html";
export const photoRows = [
  [
    "open-psd",
    "Open a layered PSD",
    "Built in",
    "Tested",
    "#riviera",
    "All five image layers opened separately.",
    "Built in",
    psd,
    "PSD is Photoshop’s own format.",
  ],
  [
    "curves",
    "Adjust contrast without changing the original",
    "Built in",
    "Project docs",
    project,
    "Reopen Curves to revise the adjustment.",
    "Built in",
    adobe +
      "adjust-color/color-corrections/apply-color-adjustments-with-adjustments-panel.html",
    "Use a Curves adjustment layer.",
  ],
  [
    "masks",
    "Limit an edit to part of a photo",
    "Built in",
    "Project docs",
    project,
    "Mask an adjustment to isolate the subject.",
    "Built in",
    adobe +
      "create-manage-layers/color-adjustment-fill-layers/use-layer-masks-to-target-adjustment-or-fill-layers.html",
    "Paint on the mask to reveal the effect.",
  ],
  [
    "history",
    "Compare two edits",
    "Built in",
    "Project docs",
    project,
    "Toggle Last State switches between two edits.",
    "Built in",
    adobe + "get-started/set-up-toolbars-panels/history-panel-overview.html",
    "Switch between snapshots in History.",
  ],
  [
    "psd-handoff",
    "Hand back editable text and masks",
    "Unverified",
    "Format notes",
    pinned + "/docs/file-format-parity.md",
    "Our poster has no live type or masks. Try a copy of your own file.",
    "Built in",
    psd,
    "Keep layers intact and check that your client has the fonts.",
  ],
  [
    "actions",
    "Reuse Photoshop actions",
    "Partial",
    "Known limits",
    pinned + "/docs/atn.md#L10-L14",
    "Playback stops at an unsupported step and names it.",
    "Built in",
    adobe + "automate-tasks/process-a-batch-of-files/batch-process-files.html",
    "Apply an action to a folder of photos.",
  ],
  [
    "plugins",
    "Run Photoshop UXP panels",
    "Unsupported",
    "Known limits",
    pinned + "/docs/gaps.md",
    "PhotoCraft uses its own plug-in format.",
    "Built in",
    adobe + "app-integrations/install-and-manage-marketplace-plugins.html",
    "Install compatible plug-ins from Marketplace.",
  ],
] as const;

export const reportCopy = {
  jump: "Compare features ↓",
  heading: "Photo editing, feature by feature", // i18n-ignore: English editorial edition only.
  method: "How we checked",
  intro:
    "Both editors cover everyday retouching. The bigger question is whether you can bring your files, presets and plug-ins with you.",
  addon: "With mod · Drag a divider",
  date: "How we checked · December 19, 2026",
  order:
    "The rows follow a poster project from opening the artwork to handing it off. We put studio automation last because it matters most when you repeat a job. We don’t have usage data to rank these tasks by popularity.",
  test: "We opened the Riviera sample in a modified build of PhotoCraft 0.24.6. Only the row marked Tested comes from that session. The other entries describe what each project documents. We didn’t run Photoshop or test a return trip between editors.",
  scope:
    "The optional History wipe mod adds a divider to the built-in comparison. Partial means there’s a known limit. Unverified means we don’t have enough evidence to say.",
};
