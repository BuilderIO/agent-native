import type { Question } from "./store-comparison-questions";

export const artsQuestions: Record<string, Question[]> = {
  indesign: [
    [
      "Why did my text reflow on the second computer, even though I packaged the file?",
      "**Adobe Fonts are left out of the package.** Check which fonts are active there; a substitute can change line breaks and push a caption onto the next page. Compare the first paragraph that changed against your reference PDF before adjusting the layout.",
      "What InDesign includes in a package",
      "https://helpx.adobe.com/indesign/desktop/print/preflight/package-files-for-output.html",
    ],
    [
      "Can I send a printer a PDF straight from DesignCraft?",
      "**Yes, if the printer accepts PDF/X-4.** DesignCraft lists that export option. Confirm the required bleed and color settings with the shop before laying out the cover, and keep a separate editable file for corrections.",
      "DesignCraft’s export formats",
      "https://github.com/storytold/designcraft#readme",
    ],
  ],
  midjourney: [
    [
      "Can I rebuild a ComfyUI workflow from a finished image?",
      "**Sometimes.** Drag the original output file onto the canvas; if the workflow is embedded, the nodes reappear. When you send a recipe to a teammate, include the workflow JSON too, in case an image service stripped it.",
      "How ComfyUI stores workflows",
      "https://docs.comfy.org/basic-concepts/workflow",
    ],
    [
      "My Mac has no NVIDIA card. Can ComfyUI still run?",
      "**Yes. ComfyUI also supports Apple silicon.** The model still has to fit your hardware, so start with the model and image size from a beginner workflow before downloading a collection of checkpoints.",
      "ComfyUI hardware requirements",
      "https://docs.comfy.org/installation/system_requirements",
    ],
  ],
  tinypng: [
    [
      "Does Squoosh upload the photo I’m compressing?",
      "**Compression happens in your browser; the image stays on your device**, according to the Squoosh project. It separately describes the site’s usage analytics, which is worth checking before you compress client material.",
      "Squoosh’s privacy notes",
      "https://github.com/GoogleChromeLabs/squoosh#privacy",
    ],
    [
      "Can I get a photo under 200 KB without cropping it?",
      "**Lower the quality first and check the size readout.** In our Squoosh example, the optional Limit size mod brought a JPEG down to 198,558 bytes. Drag the divider over hair or lettering at full size before saving; if it blurs, reduce the dimensions or try WebP if the form accepts it.",
      "See the photo before and after compression",
      "/apps/mods/squoosh-limit-size/",
    ],
  ],
  autocad: [
    [
      "Can CADCraft save the older DWG version my contractor asked for?",
      "**Check the requested version first.** CADCraft lists writes from 2000 through 2018. Use Save As on a copy and choose that version explicitly; opening an older drawing does not guarantee you can save it back in the same format.",
      "CADCraft’s file version table",
      "https://github.com/storytold/cadcraft#readme",
    ],
    [
      "The plan measures correctly on screen but prints at the wrong size. What differs?",
      "**The sheet viewport scale, not the drawing.** Model-space dimensions can be right while the paper view is scaled incorrectly. Lock the viewport, export a PDF, print at actual size, and measure a known span before you send it.",
      "CADCraft layouts and plotting",
      "https://github.com/storytold/cadcraft#readme",
    ],
  ],
  solidworks: [
    [
      "Can SolidCraft open a native SOLIDWORKS part or assembly?",
      "**Plan on a STEP copy instead.** SolidCraft lists STEP import but does not list native SLDPRT or SLDASM import. Keep the SOLIDWORKS files if the next revision depends on the original sketches or assembly mates.",
      "SolidCraft’s supported file formats",
      "https://github.com/tangency-labs/solidcraft#readme",
    ],
    [
      "What does a sheet-metal shop need from SolidCraft?",
      "**A flat pattern as DXF, plus a dimensioned drawing of the folded part.** Ask whether the shop wants bend lines included, and let it confirm the finished dimensions from the drawing before cutting.",
      "SolidCraft sheet metal and drawing tools",
      "https://github.com/tangency-labs/solidcraft#readme",
    ],
  ],
  "substance-3d-painter": [
    [
      "Can I keep editing a Substance Painter project in TextureCraft?",
      "**Keep the original Painter project for layer edits.** TextureCraft lists mesh imports such as FBX and GLB, and we could not confirm it opens a Painter .spp file with masks and generators intact. Export the mesh and finished textures before switching.",
      "TextureCraft’s supported files",
      "https://github.com/storytold/texturecraft#readme",
    ],
    [
      "How do I send a painted model to someone without TextureCraft?",
      "**Export a textured GLB** if the reviewer’s viewer supports it, then open the file in that viewer yourself first. A missing texture or a change in lighting can be easier to spot on the model than in a folder of maps.",
      "TextureCraft mesh and texture exports",
      "https://github.com/storytold/texturecraft#readme",
    ],
  ],
  "substance-3d-designer": [
    [
      "Can I change the nodes inside a published SBSAR in MaterialCraft?",
      "**You need the source graph for that.** A published SBSAR only lets you adjust the controls its author exposed. If a client wants a different pattern build, ask for the original SBS project and its resources.",
      "What Adobe includes in a published material",
      "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/publishing-substance-3d-asset-files-sbsar",
    ],
    [
      "Why did my MaterialCraft graph lose its images on another computer?",
      "**A standalone .sbs can depend on a nearby resources folder.** Send both together, or save a .mcraft package that bundles graph and resources. Open it from a different folder to catch missing images before the handoff.",
      "How MaterialCraft packages a graph",
      "https://github.com/storytold/materialcraft#readme",
    ],
  ],
  conductor: [
    [
      "Why can’t the second agent see the first agent’s changes?",
      "**Each worktree has its own files.** If it needs to test an unfinished change, point it at the same working copy. For independent work, commit first and start the second branch from that commit.",
      "How Git worktrees separate changes",
      "https://git-scm.com/docs/git-worktree",
    ],
    [
      "Should a code reviewer get a separate workspace?",
      "**Only if the reviewer needs to try a competing fix.** To review an uncommitted change, use the existing workspace so the reviewer sees the same files. A separate workspace makes sense when the fix has to ship independently.",
      "Conductor’s guide to choosing a workspace",
      "https://www.conductor.build/docs/concepts/parallel-agents",
    ],
  ],
  cursor: [
    [
      "Why does Tab accept a completion instead of Zed’s suggested edit?",
      "**The completion menu can take priority.** On a Mac, try Option–Tab to accept the predicted edit. If you want Tab to do that even with the menu open, Zed documents a keybinding for AcceptEditPrediction.",
      "Zed’s prediction shortcuts",
      "https://zed.dev/docs/ai/edit-prediction",
    ],
    [
      "Will my coding agent follow me from Cursor to Zed?",
      "**Check whether it supports ACP**, the protocol Zed uses for external agents. Before moving a long project, reopen one conversation and see what history survives; that depends on the integration.",
      "External agents in Zed",
      "https://zed.dev/docs/ai/agent-panel",
    ],
  ],
  warp: [
    [
      "Can Ghostty jump back to the start of a long command’s output?",
      "**Yes, with shell integration.** Bind Ghostty’s jump_to_prompt action to move to the previous prompt. If you send teammates a command with its output often, Warp’s shareable blocks still cover that job.",
      "Ghostty shell integration",
      "https://ghostty.org/docs/features/shell-integration",
    ],
    [
      "Why do new Ghostty tabs open in my home folder?",
      "**Shell integration may not be active for that shell.** Integration lets Ghostty inherit the working directory from the focused terminal. Check it is enabled for the shell the new tab uses.",
      "How Ghostty tracks working directories",
      "https://ghostty.org/docs/features/shell-integration",
    ],
  ],
  "claude-code": [
    [
      "Do I have to rewrite my CLAUDE.md files for OpenCode?",
      "**Usually not.** OpenCode reads CLAUDE.md in a directory that has no AGENTS.md. If both exist in the same folder, AGENTS.md takes precedence, so move any build instructions you still need into that file.",
      "OpenCode’s CLAUDE.md fallback",
      "https://opencode.ai/docs/instructions/",
    ],
    [
      "Why does OpenCode still ask about a command I allowed?",
      "**The last matching permission rule wins.** A broad rule placed after your exception can override it. Put the general rule first, then the narrow exception, and check the exact command including its arguments.",
      "How OpenCode evaluates permission rules",
      "https://opencode.ai/docs/permissions/",
    ],
  ],
  manus: [
    [
      "Can OpenClaw here have a report ready before I open my laptop?",
      "**No. This edition disables scheduling and runs on demand**, even though upstream OpenClaw supports automations. Manus can run while your laptop sleeps, so keep time-sensitive morning reports there or on another always-on service.",
      "Upstream OpenClaw automations",
      "https://docs.openclaw.ai/automation/cron-jobs",
    ],
    [
      "For a one-off summary, what should I save before closing the session?",
      "**Save the finished report and its inputs.** A one-off summary of yesterday’s notes does not need a persistent cloud computer. Reach for one when the next run needs yesterday’s files or a process must keep running between visits.",
      "Manus on temporary and persistent sessions",
      "https://manus.im/en/blog/manus-cloud-computer",
    ],
  ],
  arc: [
    [
      "Does an Arc Markdown export include my Easels?",
      "**No, Easels need a separate export.** On a Mac, save the Easels you created as a ZIP, unzip it, and open index.html. For a shared Easel, ask its owner for a copy you need to keep.",
      "Arc’s instructions for saving Easels",
      "https://resources.arc.net/hc/en-us/articles/25583851606039-How-Do-I-Export-My-Data-from-Arc",
    ],
    [
      "Can I turn a Zen Glance preview into a regular tab?",
      "**Use the expand button in Glance.** The page opens in its own tab and you keep your place in the original one. If your Peek shortcut from Arc differs, you can change the trigger under Look and Feel in Zen’s settings.",
      "Zen’s Glance controls",
      "https://docs.zen-browser.app/user-manual/glance",
    ],
  ],
  lucidchart: [
    [
      "Will links in my Lucidchart diagram still work after a Visio export?",
      "**Web links survive; links to pages and layers do not.** Lucid also lists document and email actions as unsupported in Visio exports. Keep a copy in Lucidchart if people navigate a process by clicking through several pages.",
      "Lucidchart’s Visio export limits",
      "https://help.lucid.co/hc/en-us/articles/16324571257492-Export-or-print-a-Lucid-document",
    ],
    [
      "Can my team review a diagram change in a GitHub pull request?",
      "**Yes, if the diagram is Mermaid text.** Put the source in a Markdown file in a fenced code block labeled mermaid. GitHub renders it, and reviewers can see which connection changed in the text diff.",
      "GitHub’s Mermaid examples",
      "https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/creating-diagrams",
    ],
    [
      "Which free editor fits the diagram I’m starting?",
      "**Start from what you have.** Text that becomes a diagram points to Mermaid, tables you want as SQL to drawDB, and a DOT graph to Graphviz, which lays it out for you. Keep Lucidchart when reviewers must co-edit the original document.",
      "GitHub’s Mermaid examples",
      "https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/creating-diagrams",
    ],
  ],
};
