import type { Reading } from "./store-alternative-guides";

export const artsGuides: Partial<Record<string, Reading>> = {
  indesign: {
    lead: "If the printer wants a finished PDF, try laying out a chapter in DesignCraft. If another designer needs to revise your InDesign file, agree on an editable format before moving the book.",
    options: {
      designcraft: {
        fit: "Lay out a publication whose text keeps changing.",
        detail:
          "Add a paragraph near the start of a two-page spread. Follow the last line into the next column, then check the end of the story for missing text. Compare the page count with your original PDF before you send the revision.",
      },
    },
    notes: [
      {
        title: "What can you send back?", // i18n-ignore: English editorial edition only.
        detail:
          "DesignCraft can read InDesign’s INDD files. For exchange in both directions, it lists IDML. Send a sample IDML file to the next designer. Ask them to reopen it in InDesign, change a heading and check where the page breaks fall.",
        label: "DesignCraft file formats", // i18n-ignore: English editorial edition only.
        url: "https://github.com/storytold/designcraft#readme",
      },
      {
        title: "Keep the linked artwork", // i18n-ignore: English editorial edition only.
        detail:
          "Before leaving InDesign, run Preflight to catch missing fonts and linked images. Package the document with its assets and keep a reference PDF so you can spot a substituted font or a missing photograph later.",
        label: "Adobe’s packaging instructions", // i18n-ignore: English editorial edition only.
        url: "https://helpx.adobe.com/indesign/desktop/print/preflight/package-files-for-output.html",
      },
    ],
  },
  midjourney: {
    lead: "Midjourney is the simpler starting point if you want to describe an image and see variations. ComfyUI is worth the setup if you want to save the steps behind a result and change them one at a time.",
    options: {
      comfyui: {
        fit: "Build a reusable image recipe on your Mac.",
        detail:
          "Run the starter workflow first. It works without a model. For a text-to-image workflow, choose a model and save the workflow alongside the image. The seed sets the starting noise. Keep it fixed while you change the prompt. Then try a new seed with the same words.",
      },
    },
    notes: [
      {
        title: "Start with one picture", // i18n-ignore: English editorial edition only.
        detail:
          "Try “a blue enamel kettle on a cream background, soft window light.” In Midjourney, a short description like this is enough to start. If changing the color or lighting in words gets you the result you need, you may have little use for a canvas full of controls.",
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
          "In Agent-Native, drop in several photos to compare sizes and save individual JPEGs. The optional Compress multiple images mod adds a ZIP download. If an upload form caps each photo at 200 KB, the Limit size mod can target that limit.",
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
    lead: "Try CADCraft for a new 2D floor plan. If you exchange DWG files with an AutoCAD team, start with a sheet that links to another drawing. The walls might appear even if the electrical plan is missing.",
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
          "CADCraft lists DWG reading through the 2018 file format. Its project notes say the 2018 reader was tested only with computer-generated samples. Keep the original and save your changes to a separate file until you’ve checked a real project in both editors.",
        label: "CADCraft’s DWG and DXF support", // i18n-ignore: English editorial edition only.
        url: "https://github.com/storytold/cadcraft#readme",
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
    lead: "Try SolidCraft for a new bracket whose dimensions may change. If you’re moving a SolidWorks assembly, check how the parts move together before committing to a switch.",
    options: {
      solidcraft: {
        fit: "Build a part from a sketch you can revise.",
        detail:
          "Sketch a plate 80 mm wide with a hole 10 mm from each end. Widen the plate to 100 mm. If both offsets hold, the hole centers should now be 80 mm apart. Try the same edit after reopening the saved project.",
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
    lead: "Try TextureCraft for a new prop you want to paint directly in 3D. If your studio relies on a Substance Painter export preset, check one finished prop in the game engine before moving the rest.",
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
    lead: "MaterialCraft can turn one pattern into a family of textures. The deciding question is who adjusts the material next. A set of exported images works for a finished floor, while another artist may need a wear slider inside their own app.",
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
          "MaterialCraft can export texture maps. Keep the graph so you can make changes later. Give the artist the color and roughness maps for both finishes and check that they line up on the same floor.",
        label: "MaterialCraft’s export examples", // i18n-ignore: English editorial edition only.
        url: "https://github.com/storytold/materialcraft#readme",
      },
      {
        title: "For an adjustable material", // i18n-ignore: English editorial edition only.
        detail:
          "Substance Designer can publish an SBSAR file with controls the recipient can adjust. If your pipeline requires SBSAR, keep Designer available until you can open a replacement asset in the target app and change the wear there.",
        label: "Adobe’s guide to publishing SBSAR files", // i18n-ignore: English editorial edition only.
        url: "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/substance-graphs/publishing-substance-3d-asset-files-sbsar",
      },
    ],
  },
  conductor: {
    lead: "If you use Conductor to run coding agents in parallel, try T3 Code with two changes you’d ship separately. Each conversation can have its own working copy of the project, so you can keep one change while revising the other.",
    options: {
      t3: {
        fit: "Review each agent’s changes beside its conversation.",
        detail:
          "Give one agent the signup form and the other the help page. Ask both to change the same phrase. Inspect the files changed in each thread. Could you ship the help text while the form still needs work?",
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
    lead: "VS Code combines an editor, a terminal and a huge extension library. You can keep much of that familiar workspace with its open-source codebase, or choose an editor built around collaboration, keyboard shortcuts or the Mac.",
    takeaway:
      "**VS Code (Open Source)** feels most familiar. Choose **Zed** for pair programming, **Lapce** for Vim-style editing or **CodeEdit** for a native Mac experience.",
    perspective: {
      heading: "What carries over from VS Code", // i18n-ignore: English editorial edition only.
      text: "The biggest difference is **extension support**. Microsoft’s VS Code distribution has access to its Marketplace. The open-source edition here uses Open VSX, and the other editors have their own extension ecosystems. A debugger or language extension you rely on can narrow the choice quickly.", // i18n-ignore: English editorial edition only.
    },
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
    lead: "If you rely on Cursor Tab, try Zed’s edit predictions while you type. If you usually ask an agent to change several files, try that separately. The two features have different settings and can use different models.",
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
          "Change a function argument and start updating the next call. Look at what Zed suggests before pressing Tab. Does it predict the new argument, or just finish the line? Repeat this in a file you edit often.",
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
    lead: "Ghostty works well for keeping a shell beside a running log on a Mac. If you use Warp to find and share the output of one command, try that task first. A split pane solves a different problem.",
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
    lead: "OpenCode lets you choose a model provider and review a coding session in a web app on your Mac. If you depend on Claude Code’s terminal commands or project permissions, check those before moving a real repository.",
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
    lead: "Does your morning report need to run while your laptop is asleep? Manus offers a cloud computer for unattended jobs. OpenClaw in Agent-Native is a better fit for trying an agent on your Mac and inspecting each tool it uses.",
    options: {
      openclaw: {
        fit: "Run a report on demand and inspect which tools the agent uses.",
        detail:
          "Start with a sample folder and ask for a summary of yesterday’s notes. Check which files the agent read. A remote model may receive text from local files. Check your provider’s data settings before using private notes.",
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
