import type { Question } from "./store-comparison-questions";

export const artsQuestions: Record<string, Question[]> = {
  indesign: [
    [
      "Why did the text reflow even though I packaged the InDesign file?",
      "**Adobe Fonts are left out of the package.** Check which fonts are active on the second computer. A substitute can change line breaks enough to push a caption onto the next page. Compare the first changed paragraph with your reference PDF.",
      "What InDesign includes in a package",
      "https://helpx.adobe.com/indesign/desktop/print/preflight/package-files-for-output.html",
    ],
    [
      "Can I send the printer a PDF directly from DesignCraft?",
      "**Yes, if the printer accepts PDF/X-4.** DesignCraft lists that export option. Ask the shop for its required bleed and color settings before laying out the cover. Keep a separate editable file for corrections.",
      "DesignCraft’s export formats",
      "https://github.com/storytold/designcraft#readme",
    ],
  ],
  midjourney: [
    [
      "Can I recreate a ComfyUI workflow from a finished image?",
      "**Sometimes.** Drag the original output file onto the ComfyUI canvas. If the workflow is embedded, the nodes should reappear. When sending a recipe to a teammate, include the workflow JSON too, in case an image service strips that information.",
      "How ComfyUI stores workflows",
      "https://docs.comfy.org/basic-concepts/workflow",
    ],
    [
      "Do I need an NVIDIA graphics card to run ComfyUI?",
      "**No. ComfyUI also supports Apple silicon.** The model you choose still has to fit your hardware. Start with the model and image size from a beginner workflow before downloading a large collection of checkpoints.",
      "ComfyUI hardware requirements",
      "https://docs.comfy.org/installation/system_requirements",
    ],
  ],
  tinypng: [
    [
      "Does Squoosh upload the image I’m compressing?",
      "**Compression happens in your browser.** The Squoosh project says the image stays on your device. It separately describes the usage analytics the site collects, which is worth checking if you work with client material.",
      "Squoosh’s privacy notes",
      "https://github.com/GoogleChromeLabs/squoosh#privacy",
    ],
    [
      "Can I get a photo under 200 KB without cropping it?",
      "**Yes, if lowering the quality saves enough bytes.** In our Squoosh example, the optional Limit size mod brought a JPEG down to 198,558 bytes. If the result looks blurry, reduce the image dimensions or try WebP if the form accepts it.",
      "See the photo before and after compression",
      "/apps/mods/squoosh-limit-size/",
    ],
  ],
  autocad: [
    [
      "Can CADCraft save an older DWG for a contractor?",
      "**Check the requested DWG version first.** CADCraft lists writes from 2000 through 2018. Use Save As on a copy and choose the contractor’s version explicitly. Opening an older drawing doesn’t guarantee you can save it back in that same format.",
      "CADCraft’s file version table",
      "https://github.com/storytold/cadcraft#readme",
    ],
    [
      "Why does a floor plan look right on screen but print at the wrong size?",
      "**Check the viewport scale on the sheet.** A drawing can have the right dimensions in model space while its view on paper is scaled incorrectly. Lock the viewport, export a PDF and print at actual size before measuring a known span.",
      "CADCraft layouts and plotting",
      "https://github.com/storytold/cadcraft#readme",
    ],
  ],
  solidworks: [
    [
      "Can I open a native SOLIDWORKS part in SolidCraft?",
      "**Ask for a STEP copy.** SolidCraft lists STEP import but doesn’t list native SLDPRT or SLDASM import. Keep the SOLIDWORKS files if the next revision depends on the original sketches or assembly mates.",
      "SolidCraft’s supported file formats",
      "https://github.com/tangency-labs/solidcraft#readme",
    ],
    [
      "What should I send a shop that needs to cut a sheet metal part?",
      "**SolidCraft can export a flat pattern as DXF.** Ask the shop whether it wants bend lines included. Send a dimensioned drawing of the folded part too, so the shop can confirm the finished dimensions before cutting.",
      "SolidCraft sheet metal and drawing tools",
      "https://github.com/tangency-labs/solidcraft#readme",
    ],
  ],
  "substance-3d-painter": [
    [
      "Can I keep painting an existing Substance Painter project in TextureCraft?",
      "**Keep the original Painter project for layer edits.** TextureCraft lists mesh imports such as FBX and GLB. We couldn’t confirm that it opens a Painter .spp file with its masks and generators intact. Export the mesh and finished textures before switching.",
      "TextureCraft’s supported files",
      "https://github.com/storytold/texturecraft#readme",
    ],
    [
      "Can I send a painted model to someone who doesn’t have TextureCraft?",
      "**Export a textured GLB** if your reviewer’s viewer supports it. Open the file in that viewer before sending it. A missing texture or a change in how light catches a surface can be easier to see on the model than in a folder of maps.",
      "TextureCraft mesh and texture exports",
      "https://github.com/storytold/texturecraft#readme",
    ],
  ],
  "substance-3d-designer": [
    [
      "Can I edit the nodes inside an SBSAR file?",
      "**You need the source graph to change the nodes.** A published SBSAR lets you adjust controls the author exposed. If a client wants to change how the pattern is built, ask for the original SBS project and its resources.",
      "What Adobe includes in a published material",
      "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/publishing-substance-3d-asset-files-sbsar",
    ],
    [
      "Why did my MaterialCraft graph lose images on another computer?",
      "**A standalone .sbs can depend on a nearby resources folder.** Send both together, or save a .mcraft package to bundle the graph and its resources. Open the package from a different folder to catch missing images before the handoff.",
      "How MaterialCraft packages a graph",
      "https://github.com/storytold/materialcraft#readme",
    ],
  ],
  conductor: [
    [
      "Why can’t the second agent see the changes the first one made?",
      "**Each worktree has its own files.** If the second agent needs to test an unfinished change, point it at the same working copy. For independent work, commit the change first and start the second branch from that commit.",
      "How Git worktrees separate changes",
      "https://git-scm.com/docs/git-worktree",
    ],
    [
      "Should I create a separate workspace for a code review?",
      "**Use the existing workspace to review an uncommitted change.** A separate workspace makes sense when the reviewer wants to try a competing implementation or prepare a fix that needs to ship independently.",
      "Conductor’s guide to choosing a workspace",
      "https://www.conductor.build/docs/concepts/parallel-agents",
    ],
  ],
  cursor: [
    [
      "Why does Tab complete one word instead of accepting Zed’s suggested edit?",
      "**The completion menu can take priority.** On a Mac, try Option–Tab to accept the predicted edit. If you want Tab to do that even while the menu is open, Zed documents a keybinding for AcceptEditPrediction.",
      "Zed’s prediction shortcuts",
      "https://zed.dev/docs/ai/edit-prediction",
    ],
    [
      "Can I keep using my coding agent if I move to Zed?",
      "**Check whether the agent supports ACP**, the protocol Zed uses to connect external agents. Before moving a long project, try reopening a conversation. History and usage details depend on the integration.",
      "External agents in Zed",
      "https://zed.dev/docs/ai/agent-panel",
    ],
  ],
  warp: [
    [
      "Can Ghostty jump back to the start of a long command’s output?",
      "**Yes, with shell integration.** Bind Ghostty’s jump_to_prompt action to move back to the previous prompt. If you regularly send teammates a command together with its output, Warp’s shareable blocks are still convenient.",
      "Ghostty shell integration",
      "https://ghostty.org/docs/features/shell-integration",
    ],
    [
      "Can a new Ghostty tab start in the project I’m working on?",
      "**Yes.** Shell integration lets Ghostty inherit the working directory from the focused terminal. If new tabs keep starting in your home folder, check whether integration is active for the shell you use.",
      "How Ghostty tracks working directories",
      "https://ghostty.org/docs/features/shell-integration",
    ],
  ],
  "claude-code": [
    [
      "Do I need to rewrite my CLAUDE.md files for OpenCode?",
      "**Usually you can keep them.** OpenCode reads CLAUDE.md in a directory that has no AGENTS.md. If both exist in the same folder, AGENTS.md takes precedence. Move any build instructions you still need into that file.",
      "OpenCode’s CLAUDE.md fallback",
      "https://opencode.ai/docs/instructions/",
    ],
    [
      "Why does OpenCode keep asking about a command I already allowed?",
      "**The last matching rule wins.** Look for a broad rule after your exception. Put the general rule first, then the narrow exception for the command you want to allow. Check the exact command, including its arguments.",
      "How OpenCode evaluates permission rules",
      "https://opencode.ai/docs/permissions/",
    ],
  ],
  manus: [
    [
      "I’ve seen OpenClaw run scheduled jobs. Why can’t I schedule one here?",
      "**The Agent-Native edition runs on demand.** Upstream OpenClaw supports automations, but this edition disables scheduling. If you need a report delivered before you open your laptop, keep that job on an always-on service.",
      "Upstream OpenClaw automations",
      "https://docs.openclaw.ai/automation/cron-jobs",
    ],
    [
      "Do I need a persistent cloud computer for a one-time analysis?",
      "**A temporary session can handle a one-off report.** Save the finished report and its inputs before you close it. A persistent computer becomes useful when the next run needs yesterday’s files or a process has to keep running between visits.",
      "Manus on temporary and persistent sessions",
      "https://manus.im/en/blog/manus-cloud-computer",
    ],
  ],
  arc: [
    [
      "Does Arc’s Markdown export include my Easels?",
      "**Easels need a separate export.** On a Mac, Arc can save the Easels you created as web pages in a ZIP. Unzip it and open index.html. Ask the owner for a copy of any shared Easel you need to keep.",
      "Arc’s instructions for saving Easels",
      "https://resources.arc.net/hc/en-us/articles/25583851606039-How-Do-I-Export-My-Data-from-Arc",
    ],
    [
      "Can I turn a Zen link preview into a regular tab?",
      "**Use the expand button in Glance.** The page opens in its own tab and you keep your place in the original one. If you used a different shortcut for Peek in Arc, you can change the trigger under Look and Feel in Zen’s settings.",
      "Zen’s Glance controls",
      "https://docs.zen-browser.app/user-manual/glance",
    ],
  ],
  lucidchart: [
    [
      "Will the links in my Lucidchart diagram still work after a Visio export?",
      "**Web links survive, but links to pages and layers don’t.** Lucid also lists document and email actions as unsupported in Visio exports. Keep a copy in Lucidchart if people navigate a process by clicking through several pages.",
      "Lucidchart’s Visio export limits",
      "https://help.lucid.co/hc/en-us/articles/16324571257492-Export-or-print-a-Lucid-document",
    ],
    [
      "Can my team review diagram changes in a GitHub pull request?",
      "**Yes. Put the Mermaid source in a Markdown file** inside a fenced code block labeled mermaid. GitHub renders the diagram, and reviewers can see exactly which connection changed in the text diff.",
      "GitHub’s Mermaid examples",
      "https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/creating-diagrams",
    ],
  ],
};
