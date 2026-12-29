// i18n-raw-literal-disable-file: English guide catalog. Localized entries come from howto.json.
import howto from "../../i18n/guides/en-US/howto.json";
export const psdGuide = {
  path: "/apps/guides/edit-text-in-a-psd/",
  title: "How to open a PSD file without Photoshop",
  description:
    "View a PSD on a Mac or in your browser. To change the text, find the editable layer, replace the words and save a layered copy in PhotoCraft.",
};
export const pdfGuide = {
  path: "/apps/guides/combine-pdfs/",
  title: howto.combinePdfs.title,
  description: howto.combinePdfs.description,
};
export const visioGuide = {
  path: "/apps/alternatives/visio/",
  title: "How to open a Visio file without Visio",
  description:
    "Compare draw.io, LibreOffice Draw and Lucidchart for editing Visio files. See which connectors survived our imports and how to check your diagram before you save.",
};
export const pdfFormGuide = {
  path: "/apps/guides/fill-out-a-pdf-form/",
  title: howto.fillForm.title,
  description: howto.fillForm.description,
};
export const sqlGuide = {
  path: "/apps/guides/sql-to-er-diagram/",
  title: howto.sqlDiagram.title,
  description: howto.sqlDiagram.description,
};
export const mermaidGuide = {
  path: "/apps/guides/mermaid-er-diagram/",
  title: howto.mermaidEr.title,
  description: howto.mermaidEr.description,
};
export const obsidianGuide = {
  path: "/apps/guides/obsidian-templates/",
  title: howto.obsidianTemplates.title,
  description: howto.obsidianTemplates.description,
};
export const worktreeGuide = {
  path: "/apps/guides/git-worktrees/",
  title: "How to use Git worktrees for parallel coding",
  description:
    "Add a second working folder to your Git repository, commit a fix and remove the folder while keeping the branch and your original edits.",
};
export const pdfDeleteGuide = {
  path: "/apps/guides/delete-a-page-from-a-pdf/",
  title: howto.deletePage.title,
  description: howto.deletePage.description,
};
export const snippetGuide = {
  path: "/apps/guides/vs-code-custom-snippets/",
  title: howto.vsSnippets.title,
  description: howto.vsSnippets.description,
};
export const sequenceGuide = {
  path: "/apps/guides/mermaid-sequence-diagram/",
  title: howto.mermaidSequence.title,
  description: howto.mermaidSequence.description,
};
export const rawGuide = {
  path: "/apps/guides/raw-to-jpeg/",
  title: howto.rawExport.title,
  description: howto.rawExport.description,
};
export const claudeGuide = {
  title: "CLAUDE.md examples and best practices",
  path: "/apps/guides/claude-md/",
  description:
    "Copy a project-specific CLAUDE.md, see what to keep or cut, learn from real open-source repos, share AGENTS.md, and verify what Claude Code loaded.",
};
export const ghosttyGuide = {
  path: "/apps/guides/ghostty-split-panes/",
  title: "How to split panes in Ghostty",
  description:
    "Split, switch and close panes using the default Ghostty shortcuts on macOS and Linux.",
};
export const aiGuide = {
  path: "/apps/guides/open-ai-file/",
  title: "How to open an .ai file without Illustrator on a Mac",
  description:
    "View an Illustrator file in Quick Look, open artwork saved without PDF content in VectorCraft and check a copy for font changes.",
};
export const logoGuide = {
  path: "/apps/guides/trace-a-png-logo/",
  title: "How to turn a PNG logo into an editable SVG",
  description:
    "Trace a flat logo in VectorCraft, change one color and save real SVG paths. Try the example PNG and compare the finished SVG.",
};
export const excalidrawGuide = {
  path: "/apps/guides/mermaid-to-excalidraw/",
  title: "How to edit a Mermaid flowchart in Excalidraw",
  description:
    "Import a Mermaid flowchart, edit its layout, labels and colors in Excalidraw, and save an editable drawing.",
};
export const openCodeClaudeGuide = {
  path: "/apps/guides/opencode-vs-claude-code/",
  title: "OpenCode vs Claude Code: Which Fits Your Workflow?",
  description:
    "Compare OpenCode’s multi-provider model choice and open-source plugins with Claude Code’s native Claude setup, lifecycle hooks and hosted cloud schedules.",
};
export const piGuide = {
  path: "/apps/guides/opencode-vs-pi/",
  title: "OpenCode vs Pi: which coding agent should you use?",
  description:
    "Compare OpenCode’s built-in planning and review tools with Pi’s TypeScript extensions. See both terminals, token use and coding benchmarks.",
};
export const dockerGuide = {
  path: "/apps/guides/open-webui-docker/",
  title: "How to run Open WebUI in Docker",
  description:
    "Start Open WebUI on your Mac with docker run, connect a model and keep your chats in a Docker volume.",
};
export const taskGuides = [
  openCodeClaudeGuide,
  dockerGuide,
  piGuide,
  aiGuide,
  logoGuide,
  excalidrawGuide,
  ghosttyGuide,
  claudeGuide,
  sequenceGuide,
  rawGuide,
  snippetGuide,
  pdfDeleteGuide,
  worktreeGuide,
  mermaidGuide,
  obsidianGuide,
  psdGuide,
  pdfGuide,
  pdfFormGuide,
  sqlGuide,
  visioGuide,
];
export const taskIndex = {
  path: "/apps/guides/",
  title: howto.title,
  description: howto.description,
};

export const visioLink = "Compare how apps open Visio files";
export const taskIntro = "See our guide to";
