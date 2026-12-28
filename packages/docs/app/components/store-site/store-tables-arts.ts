import type { Reading } from "./store-alternative-guides";

export const artsTables: Record<string, NonNullable<Reading["comparison"]>> = {
  indesign: {
    columns: ["DesignCraft", "Adobe InDesign"],
    rows: [
      [
        "Revise a chapter",
        "Link text frames so a longer paragraph flows onto the next page",
        "Edit the story in its existing chain of text frames",
      ],
      [
        "Return an editable file",
        "Export IDML and check page breaks and endnote numbering in InDesign",
        "Send the original INDD with its linked artwork",
      ],
      [
        "Send to print",
        "Check a sample PDF/X-4 with the printer for bleed and color",
        "Run Preflight before exporting the printer’s requested PDF",
      ],
    ],
  },
  midjourney: {
    columns: ["ComfyUI", "Midjourney"],
    rows: [
      [
        "Make a first image",
        "Load a model into a text-to-image workflow",
        "Describe the picture in a prompt",
      ],
      [
        "Try a different color",
        "Keep the seed fixed and change the color in the prompt",
        "Use Remix to change the prompt for a variation",
      ],
      [
        "Reuse settings or references",
        "Save the workflow and record which model it needs",
        "Reuse the prompt and a favorite image as a style reference",
      ],
    ],
  },
  tinypng: {
    columns: ["Squoosh", "TinyPNG"],
    rows: [
      [
        "Shrink a photo",
        "Adjust quality and watch the file size change",
        "Upload the photo for automatic compression",
      ],
      [
        "Check fine detail",
        "Drag the divider across hair or lettering",
        "Compare the downloaded image with the original",
      ],
      [
        "Compress several photos",
        "The optional Compress multiple images mod saves JPEGs or a ZIP without a file size target",
        "Upload several files together",
      ],
      [
        "Keep a logo transparent",
        "Choose a format that supports transparency, such as PNG",
        "Compress the PNG and keep its transparent edges",
      ],
    ],
  },
  autocad: {
    columns: ["CADCraft", "AutoCAD"],
    rows: [
      [
        "Draw a floor plan",
        "Draw walls to scale and add dimensions in 2D",
        "Start from your team’s drawing template and dimension styles",
      ],
      [
        "Count holes on one layer",
        "With the optional Group circles mod, expand the diameter and check each circle’s layer.",
        "On Mac, use Quick Select to count circles on the DRILL layer.",
      ],
      [
        "Open an existing DWG",
        "Ask the sender to export a DXF copy for the Agent-Native version",
        "Use External References to find any missing linked drawings",
      ],
      [
        "Send revisions back",
        "Reopen the DXF copy. Check linked drawings and measure from two edges to the center of each hole",
        "Package the DWG and its references with eTransmit",
      ],
    ],
  },
  solidworks: {
    columns: ["SolidCraft", "SOLIDWORKS"],
    rows: [
      [
        "Resize a bracket",
        "Change a sketch dimension in the editable timeline",
        "Edit the dimension in the original feature sketch",
      ],
      [
        "Check a hinge",
        "Define a joint and inspect its motion",
        "Use mates to allow rotation and restrict sliding",
      ],
      [
        "Hand off a part",
        "Export STEP for machined solids. Check that every intended body appears in the file",
        "Send the native part file if the next designer needs the sketch history",
      ],
    ],
  },
  "substance-3d-painter": {
    columns: ["TextureCraft", "Substance 3D Painter"],
    rows: [
      [
        "Paint worn edges",
        "Use a mask to keep scratches on selected corners",
        "Use a mask generator driven by the mesh’s curvature",
      ],
      [
        "Adjust a finish",
        "Change wear in the original MaterialCraft graph. The Agent-Native version of TextureCraft can’t adjust its sliders",
        "Adjust the material on a fill layer",
      ],
      [
        "Export for a game",
        "Choose an engine preset and verify the texture channels",
        "Reuse the studio’s output template for channel packing and filenames",
      ],
    ],
  },
  "substance-3d-designer": {
    columns: ["MaterialCraft", "Substance 3D Designer"],
    rows: [
      [
        "Build a tile pattern",
        "Follow each step in the graph’s thumbnail previews",
        "Connect pattern and surface nodes in a Substance graph",
      ],
      [
        "Deliver a fixed finish",
        "No browser download appeared in three tries, so verify a download before committing a fixed finish",
        "Export the graph outputs as texture images",
      ],
      [
        "Let an artist adjust wear",
        "Share the editable graph so the artist can adjust wear in MaterialCraft",
        "Expose the wear control and publish an SBSAR for a compatible app",
      ],
    ],
  },
  conductor: {
    columns: ["T3 Code", "Conductor"],
    rows: [
      [
        "Split two features",
        "Give each thread its own Git worktree",
        "Create a separate workspace for each feature",
      ],
      [
        "Write tests for unfinished code",
        "Continue in the thread that has the edits",
        "Run a second agent in the same workspace",
      ],
      [
        "Review one change",
        "Check the branch and diff in that thread",
        "Review the workspace diff, which includes edits from agents sharing it",
      ],
    ],
  },
  cursor: {
    columns: ["Zed", "Cursor"],
    rows: [
      [
        "Predict the next edit",
        "Turn on edit predictions and choose a provider",
        "Use Cursor Tab for suggestions as you type",
      ],
      [
        "Change several files",
        "Open the Agent Panel and select a provider or external agent",
        "Give Cursor Agent the task and review its edits",
      ],
      [
        "Keep familiar shortcuts",
        "The optional Cursor mode mod brings over shortcuts and themes",
        "Keep your existing keybindings and theme",
      ],
    ],
  },
  warp: {
    columns: ["Ghostty", "Warp"],
    rows: [
      [
        "Watch a build while testing",
        "Split the window and run the tests in a second pane",
        "Split the tab into two terminal panes",
      ],
      [
        "Copy one failure",
        "With shell integration, hold ⌘ and triple-click the output, then press ⌘C",
        "Right-click the block to copy the output alone or include the command",
      ],
      [
        "Get help with an error",
        "Select the error and use the optional Fix errors mod",
        "Ask Warp’s agent about the failed command block",
      ],
    ],
  },
  "claude-code": {
    columns: ["OpenCode", "Claude Code"],
    rows: [
      [
        "Start a session",
        "Choose a provider in the web app on your Mac",
        "Start Claude Code in the project’s terminal",
      ],
      [
        "Approve file changes",
        "Set the edit permission to ask before writing",
        "Use Plan Mode for read-only work, then review proposed edits in default mode",
      ],
      [
        "Restrict shell commands",
        "Set allow, ask or deny rules for command patterns",
        "Use Bash permission rules for commands that need approval or must be blocked",
      ],
    ],
  },
  manus: {
    columns: ["OpenClaw", "Manus"],
    rows: [
      [
        "Prepare a report",
        "Start a session on your Mac and point it at a notes folder",
        "Attach the notes to a one-off task. Manus analyzes them in a temporary sandbox",
      ],
      [
        "Repeat it every morning",
        "Start each run yourself in this edition",
        "Schedule the report to run while your laptop sleeps",
      ],
      [
        "Check where files go",
        "Inspect file reads and check what your model provider receives",
        "Save the report and any working files you need before the session ends",
      ],
    ],
  },
  arc: {
    columns: ["Zen", "Arc"],
    rows: [
      [
        "Move a sidebar",
        "Import Spaces and pinned tabs from the local Arc profile. Reopen ordinary tabs yourself.",
        "Stopped working on December 22, 2026. Its maker says it still exports a list of links. Keep the original profile for direct import.",
      ],
      [
        "Group project tabs",
        "Create a workspace and pin its daily tabs",
        "Kept pinned tabs and folders in a Space",
      ],
      [
        "Reach favorite sites everywhere",
        "Put frequently used sites in Essentials",
        "Showed Favorites across the Spaces in a profile",
      ],
      [
        "Separate two accounts",
        "Assign each workspace a different default container",
        "Let you assign Spaces to different profiles",
      ],
    ],
  },
};
