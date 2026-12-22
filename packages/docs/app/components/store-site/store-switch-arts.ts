import type { Reading } from "./store-alternative-guides";

export const artsGuides: Partial<Record<string, Reading>> = {
  indesign: {
    lead: "If the next designer needs an **editable INDD file**, keep InDesign. DesignCraft exported a four-page magazine with selectable text. We didn’t check whether an IDML exchange preserved the layout or whether the PDF met a printer’s requirements.",
    options: {
      designcraft: {
        fit: "Lay out a publication whose text keeps changing.",
        detail:
          "A late correction to a chapter can push a photo caption onto the next page. With linked text frames, the story flows into the next column. Check the final frame for overflow before sending the PDF to print.",
      },
    },
    notes: [
      {
        title: "What can you send back?", // i18n-ignore: English editorial edition only.
        detail:
          "Try one spread with linked text frames and a photo. Export IDML, reopen it in InDesign and compare page breaks with a PDF of the original. Copy editorial notes separately. They disappear on export.",
        label: "DesignCraft’s layout limitations", // i18n-ignore: English editorial edition only.
        url: "https://github.com/storytold/designcraft/blob/d1cedf0989c950dabd1204e6e343b40510f42feb/docs/gaps.md#L42-L76",
      },
      {
        title: "Keep the linked artwork", // i18n-ignore: English editorial edition only.
        detail:
          "Package the linked artwork in InDesign before moving the document. Relink any missing photos in DesignCraft. After the return trip, run Preflight in InDesign before printing.",
        label: "Adobe’s packaging instructions", // i18n-ignore: English editorial edition only.
        url: "https://helpx.adobe.com/indesign/desktop/print/preflight/package-files-for-output.html",
      },
    ],
  },
  midjourney: {
    lead: "Choose Midjourney to try ideas with short prompts. Choose ComfyUI to **save and rerun a sequence of edits**. We inverted and resized three solid colors without a model. Whether a generated product keeps the same lighting and framing is still an open question.",
    options: {
      comfyui: {
        fit: "Build a reusable image recipe on your Mac.",
        detail:
          "In the Store edition, open start-here-no-model.json under Workflows and run it. You’ll see a solid color inverted in the preview. To generate images from text, supply a compatible model. Keep the seed fixed while you change the prompt, then try a new seed with the same words.",
      },
    },
    notes: [
      {
        title: "Start with one picture", // i18n-ignore: English editorial edition only.
        detail:
          "Try “a blue enamel kettle on a cream background, soft window light.” In Midjourney, a short description like this is enough to start. Try the same prompt in ComfyUI with a model loaded. In both tools, change only “blue” to “red.” Compare the crop and the shadow under the kettle before choosing a tool for a catalog.",
        label: "Midjourney’s prompting guide", // i18n-ignore: English editorial edition only.
        url: "https://docs.midjourney.com/hc/en-us/articles/32023408776205-Prompt-Basics/",
      },
      {
        title: "What does the workflow need?", // i18n-ignore: English editorial edition only.
        detail:
          "ComfyUI’s first image tutorial uses a model file called a checkpoint. The Load Checkpoint step supplies the model for the rest of the workflow. When someone shares a workflow, check which model files you’ll need before trying to reproduce the image.",
        label: "Generate a first image in ComfyUI", // i18n-ignore: English editorial edition only.
        url: "https://docs.comfy.org/get_started/first_generation",
      },
    ],
  },
  tinypng: {
    lead: "For a transparent logo, TinyPNG can shrink the PNG while keeping the background clear. For a photo with a strict size limit, Squoosh lets you see which details disappear as you lower the quality.",
    options: {
      squoosh: {
        fit: "Compare a compressed image with the original.",
        detail:
          "Squoosh normally opens one photo at a time. In Agent-Native, the optional Compress multiple images mod lets you drop in several photos and save the JPEGs individually or together in a ZIP. Our 200 KB example used a separate mod, Limit size.",
      },
    },
    notes: [
      {
        title: "Will the logo sit on more than one color?", // i18n-ignore: English editorial edition only.
        detail:
          "A JPEG fills in transparent areas. Keep the PNG if your logo appears on both light and dark pages. Check the compressed version against both backgrounds, especially around a soft shadow.",
        label: "How TinyPNG handles transparency", // i18n-ignore: English editorial edition only.
        url: "https://tinypng.com/compress/png",
      },
      {
        title: "Try one photo in the browser", // i18n-ignore: English editorial edition only.
        detail:
          "Open Squoosh, drop in a photo and move the divider over a fine detail like hair. Lower the quality until the strands blur together, then raise it a little. Compare the new size with the original before saving.",
        label: "Open Squoosh", // i18n-ignore: English editorial edition only.
        url: "https://squoosh.app/",
      },
    ],
  },
  autocad: {
    lead: "Ask for a **DXF copy** before moving a floor plan to CADCraft. The Store edition can’t open or save DWG. If the electrical layout lives in a separate drawing, check that the sender included it before you start revising the plan.",
    options: {
      cadcraft: {
        fit: "Draw and dimension a 2D plan.",
        detail:
          "Measure a doorway with a known width, then plot one sheet at the scale your contractor uses. Send a copy back to a colleague in AutoCAD. Ask them to check the units, dimension labels and line weights against the original.",
      },
    },
    notes: [
      {
        title: "Which DWG version?", // i18n-ignore: English editorial edition only.
        detail:
          "The native CADCraft app supports DWG. The web edition in the Store requires DXF. Confirm which format your contractor accepts before you edit the plan.",
        label: "CADCraft’s file version table", // i18n-ignore: English editorial edition only.
        url: "https://github.com/storytold/cadcraft/blob/8c0f7658a3cadea9c9b303bd1cc80b5108328bc6/docs/file-format-parity.md#L66-L85",
      },
      {
        title: "Check the files behind the sheet", // i18n-ignore: English editorial edition only.
        detail:
          "In AutoCAD, open External References and look for linked drawings, images and PDF underlays. Bring those files along with your test drawing. A missing reference can leave a sheet looking plausible but incomplete.",
        label: "AutoCAD’s External References palette", // i18n-ignore: English editorial edition only.
        url: "https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-LT/files/GUID-7947385D-1A5D-4474-9AB9-FD5E46ADEF53.htm",
      },
    ],
  },
  solidworks: {
    lead: "SolidCraft lets you **revise a part by changing its sketch**. Moving an existing SOLIDWORKS assembly is a different job. You need the parts to fit together and to move in the same ways.",
    options: {
      solidcraft: {
        fit: "Build a part from a sketch you can revise.",
        detail:
          "Imagine a mounting plate that comes in three widths. Constrain each bolt hole to its nearest end. Now changing the width should move the holes with the edges, saving you from redrawing each size.",
      },
    },
    notes: [
      {
        title: "Does the shop need the shape or the design steps?", // i18n-ignore: English editorial edition only.
        detail:
          "SolidCraft lists STEP import and export. A shop may only need the finished solid. If your customer needs to change the original sketch, keep the SolidWorks master and check which dimensions they can actually edit in the exchanged file.",
        label: "SolidCraft’s supported formats", // i18n-ignore: English editorial edition only.
        url: "https://github.com/tangency-labs/solidcraft#readme",
      },
      {
        title: "Try moving a hinge", // i18n-ignore: English editorial edition only.
        detail:
          "SolidWorks mates control how parts can move. A hinge can look correct when closed even if its pin slides out. Rotate the hinge, then try pulling the halves apart. Check both the movement you expect and the movement you want to prevent.",
        label: "How SolidWorks mates work", // i18n-ignore: English editorial edition only.
        url: "https://help.solidworks.com/2020/english/solidworks/sldworks/c_Mates_Overview_Assemblies.htm",
      },
    ],
  },
  "substance-3d-painter": {
    lead: "Keep Substance 3D Painter if you need to **edit layers in an existing .spp project**. Try TextureCraft for painting a new model. In TextureCraft’s web version, we exported five maps in a ZIP but didn’t check how they looked in a game engine.",
    options: {
      texturecraft: {
        fit: "Paint wear onto a model and see how it catches the light.",
        detail:
          "On a painted metal case, expose a little bare metal along one corner. Rotate the light over the case in your editor and in the game engine. If the whole case shines like metal, check which channel the engine reads for metallic areas.",
      },
    },
    notes: [
      {
        title: "Can you still revise the wear?", // i18n-ignore: English editorial edition only.
        detail:
          "TextureCraft supports layers, masks and baked mesh maps. Put the scratches on their own layer and use a mask to hide them along one edge. Save the project, reopen it and soften the scratches without repainting the case.",
        label: "TextureCraft painting tools", // i18n-ignore: English editorial edition only.
        url: "https://github.com/storytold/texturecraft#readme",
      },
      {
        title: "Match the engine’s texture layout", // i18n-ignore: English editorial edition only.
        detail:
          "Painter’s output templates control how textures are delivered. Check whether your team packs roughness and metallic values into different color channels of one image. Match the channel order as well as the filenames.",
        label: "Painter’s texture export guide", // i18n-ignore: English editorial edition only.
        url: "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/export/export",
      },
    ],
  },
  "substance-3d-designer": {
    lead: "Keep Substance 3D Designer if another artist needs **adjustable controls in an SBSAR**. For a fixed finish, MaterialCraft can open an SBS graph and offers bitmap export. We haven’t verified that both editors produce the same maps from that graph.",
    options: {
      materialcraft: {
        fit: "Build variations of a surface from one graph.",
        detail:
          "Make a clean tile and a worn tile from the same pattern. Change only the wear amount. Lay several copies side by side and look for a repeating dark line along the edges before using the texture across a whole room.",
      },
    },
    notes: [
      {
        title: "For a fixed finish", // i18n-ignore: English editorial edition only.
        detail:
          "Open a copy of the SBS graph in each editor. Export the base color and normal maps at the same resolution. Apply each pair to the same tile under the same light. If grooves look raised, check the normal map’s green channel orientation before changing the graph.",
        label: "MaterialCraft’s bitmap export code", // i18n-ignore: English editorial edition only.
        url: "https://github.com/storytold/materialcraft/blob/c913d46dd0d04061be13b885212dc366e6a89123/crates/ui-egui/src/web_files.rs#L196-L216",
      },
      {
        title: "For an adjustable material", // i18n-ignore: English editorial edition only.
        detail:
          "Substance 3D Designer can publish an SBSAR file with controls the recipient can adjust. If your pipeline requires SBSAR, keep Designer available until you can open a replacement asset in the target app and change the wear there.",
        label: "Adobe’s guide to publishing SBSAR files", // i18n-ignore: English editorial edition only.
        url: "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/publishing-substance-3d-asset-files-sbsar",
      },
    ],
  },
  conductor: {
    lead: "Should the second agent see the first agent’s unfinished edits? Conductor lets agents share a workspace. For **independent changes**, both apps offer separate Git worktrees. Our T3 Code trial checked the terminal alone.",
    options: {
      t3: {
        fit: "Review each agent’s changes beside its conversation.",
        detail:
          "Say the signup flow needs a fix and the help page still shows last year’s prices. Give each job a separate worktree. Leave the signup edit uncommitted. Open the pricing diff in each app and check that it shows only the price correction. Ask the pricing agent what it sees in its copy of the signup file.",
      },
    },
    notes: [
      {
        title: "When should agents share files?", // i18n-ignore: English editorial edition only.
        detail:
          "Conductor lets agents share a workspace or work independently. If one agent writes tests for a function another agent is still editing, both need access to that new code. Keep them together or pass along the change before starting the tests.",
        label: "Conductor’s parallel agent guide", // i18n-ignore: English editorial edition only.
        url: "https://www.conductor.build/docs/concepts/parallel-agents",
      },
      {
        title: "What does a worktree separate?", // i18n-ignore: English editorial edition only.
        detail:
          "T3 Code can give each thread a Git worktree, a separate folder for its branch. Check the branch and the diff in each thread. If both copies start a development server, give them different ports so you know which version you’re looking at.",
        label: "How T3 Code uses Git worktrees", // i18n-ignore: English editorial edition only.
        url: "https://github.com/pingdotgg/t3code#readme",
      },
    ],
  },
  "vs-code": {
    lead: "Switching editors is easy until you need your usual **debugger, keyboard shortcuts** or a teammate’s help. How much of your VS Code setup can you keep in each of these four editors?",
    takeaway:
      "**VS Code (OSS)** feels most familiar. Choose **Zed** for pair programming, **Lapce** for Vim-style editing or **CodeEdit** for a native Mac experience.",
    options: {
      "code-server": {
        fit: "The familiar VS Code interface with Open VSX extensions.",
        detail:
          "This edition runs code-server, a browser-based editor built from **VS Code’s open-source core**. It keeps the file explorer, terminal and Git tools together. Agent-Native gives it a separate profile and lets you describe changes to the editor in a prompt.",
      },
      zed: {
        fit: "Real-time collaboration and multi-file editing.",
        detail:
          "Zed is a fast code editor designed for **pair programming**. Teammates can follow each other’s cursors and edit a project together. Its multibuffers are useful even when you work alone. They let you edit search results from several files in a single view.",
      },
      lapce: {
        fit: "Keyboard-first editing with optional Vim controls.",
        detail:
          "Lapce is a Rust-based code editor with **Vim-style modal editing** built in. You can switch between typing and navigating with the keyboard while keeping a graphical file tree, tabs and terminal. Its smaller plug-in catalog is the main tradeoff.",
      },
      codeedit: {
        fit: "A native Mac editor with a familiar sidebar and split views.",
        detail:
          "CodeEdit is a **native macOS editor** built in Swift. Its project navigator, inspectors and split views will feel familiar to Xcode users. It suits developers who spend most of their time in the editor and terminal and depend on relatively few extensions.",
      },
    },
    notes: [
      {
        title: "Settings and shortcuts", // i18n-ignore: English editorial edition only.
        detail:
          "A VS Code profile bundles preferences, keyboard shortcuts and extensions. Exporting it gives you a useful inventory. Zed, CodeEdit and Lapce each handle settings differently, so the same file won’t recreate your whole setup.",
        label: "VS Code profiles and export", // i18n-ignore: English editorial edition only.
        url: "https://code.visualstudio.com/docs/configure/profiles",
      },
      {
        title: "Microsoft Marketplace and Open VSX", // i18n-ignore: English editorial edition only.
        detail:
          "An extension can appear in one catalog and be absent from the other. The publisher and extension ID are better guides than the display name, particularly for language servers and debugging tools.",
        label: "Why code-server uses a different catalog", // i18n-ignore: English editorial edition only.
        url: "https://coder.com/docs/code-server/FAQ",
      },
    ],
  },
  cursor: {
    lead: "If you rely on **Cursor Tab**, try Zed’s suggestions on a familiar edit before switching. In our Mac test, Cursor reached the end of a long file sooner, but the trip back took about the same time in both editors. We tested navigation offline, so the results tell us little about which editor saves you more typing.",
    options: {
      zed: {
        fit: "Review changes across several files in one editor.",
        detail:
          "This edition runs on Apple silicon with its own settings. Open a copy of a familiar project. The optional Cursor mode mod brings over familiar shortcuts and themes. Set up AI features separately and check your provider’s charges before using them.",
      },
    },
    notes: [
      {
        title: "How much typing does Tab save?", // i18n-ignore: English editorial edition only.
        detail:
          "Enable predictions in both editors and start each from the same file. Rename an argument at the first call, then move to the next two calls. Which changes does each editor offer before you type, and what do you still have to enter?",
        label: "Zed’s edit prediction providers", // i18n-ignore: English editorial edition only.
        url: "https://zed.dev/docs/ai/edit-prediction",
      },
      {
        title: "Can you review a larger change?", // i18n-ignore: English editorial edition only.
        detail:
          "In Zed’s Agent Panel, choose a provider or connect an external agent. Ask it to change a validation message and its test. Check both edits and run the test. If your team uses a specific agent, confirm you can connect it before moving work over.",
        label: "Zed’s Agent Panel", // i18n-ignore: English editorial edition only.
        url: "https://zed.dev/docs/ai/agent-panel",
      },
    ],
  },
  warp: {
    lead: "Ghostty’s **split panes** keep a shell beside a running log. Warp’s **command blocks** are especially useful when you need to find one failure in a long build and send it to a teammate.",
    options: {
      ghostty: {
        fit: "Run shells side by side with separate settings for this edition.",
        detail:
          "For help with a failed command, select the relevant error and use the optional Fix errors mod. Leave out private paths and credentials. The Suggest commands mod lets you describe what you want to do. Read the proposed command before running it.",
      },
    },
    notes: [
      {
        title: "When Warp’s blocks matter", // i18n-ignore: English editorial edition only.
        detail:
          "Warp groups each command with its output in a block you can search, copy or share. Run a failing test followed by a long build. If you often need the first failure for a bug report, see how easily you can recover just that command and its output.",
        label: "How Warp blocks work", // i18n-ignore: English editorial edition only.
        url: "https://docs.warp.dev/terminal/blocks/",
      },
      {
        title: "When panes are enough", // i18n-ignore: English editorial edition only.
        detail:
          "Keep the build running in one Ghostty pane and rerun the failing test in another. The test output stays in view while the build scrolls. Ghostty lets you assign shortcuts to create splits and move between them.",
        label: "Ghostty’s split and navigation actions", // i18n-ignore: English editorial edition only.
        url: "https://ghostty.org/docs/config/keybind/reference",
      },
    ],
  },
  "claude-code": {
    lead: "OpenCode gives you **a choice of model providers** in one coding workspace. If your team already uses Claude Code, you can often keep its written project instructions. You’ll still need to configure permissions in OpenCode.",
    options: {
      opencode: {
        fit: "Choose a provider and review changes by session.",
        detail:
          "Connect a provider and check its usage charges. Try a sample project with one failing test. Ask for an explanation first, then request a fix. Read the diff and rerun the test yourself before accepting the change.",
      },
    },
    notes: [
      {
        title: "Which actions need your permission?", // i18n-ignore: English editorial edition only.
        detail:
          "Check your Claude Code permission rules for file edits and shell commands. Write down one action the agent may take on its own, one that should prompt you and one it should never take.",
        label: "Claude Code permission rules", // i18n-ignore: English editorial edition only.
        url: "https://code.claude.com/docs/en/permissions",
      },
      {
        title: "Try declining an edit", // i18n-ignore: English editorial edition only.
        detail:
          "OpenCode has its own permission settings. Set edits to ask first in a sample folder. Request a wording change, decline it and check that the file stayed the same. Check shell permissions separately before allowing commands.",
        label: "Configure OpenCode permissions", // i18n-ignore: English editorial edition only.
        url: "https://opencode.ai/docs/permissions/",
      },
    ],
  },
  manus: {
    lead: "Manus can run a report in the cloud while your laptop sleeps. **OpenClaw in Agent-Native runs on demand** on your Mac. Choose it to inspect a one-off analysis. Keep Manus if you need scheduled delivery.",
    options: {
      openclaw: {
        fit: "Run a report on demand and inspect which tools the agent uses.",
        detail:
          "Try two sample notes. Put “Launch Friday” in one and “Launch moved to Monday” in a later correction. Ask for the revised launch day and both filenames. Check that the agent read both and reported Monday. A remote model may receive text from local files. Check your provider’s data settings before using private notes.",
      },
    },
    notes: [
      {
        title: "Will the report be ready when you wake up?", // i18n-ignore: English editorial edition only.
        detail:
          "Keep Manus for scheduled work. Its cloud computer can run while your laptop is asleep. In Agent-Native, you start each OpenClaw session yourself. This edition disables scheduled jobs and messaging channels.",
        label: "How Manus runs scheduled work", // i18n-ignore: English editorial edition only.
        url: "https://manus.im/en/blog/manus-cloud-computer",
      },
    ],
  },
};
