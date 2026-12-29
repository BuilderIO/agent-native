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
  title: "How to combine PDFs and change the page order",
  description:
    "Combine PDFs, move pages and put two-sided scans in order with PdfCraft. No account needed.",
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
  title: "How to turn a SQL schema into an ER diagram",
  description:
    "Turn a SQL schema into a diagram in drawDB, check the foreign keys and save an image with every table in view.",
};
export const mermaidGuide = {
  path: "/apps/guides/mermaid-er-diagram/",
  title: "How to write a Mermaid ER diagram in Markdown",
  description:
    "Describe a webhook database in Mermaid, preview it in Obsidian and check both foreign keys. Download the Markdown and Mermaid files.",
};
export const obsidianGuide = {
  path: "/apps/guides/obsidian-templates/",
  title: "How to use an Obsidian daily note template for a project log",
  description:
    "Use Templates and Daily notes to create a dated build log. Try the sample vault and adapt the template to your project.",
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
  title: "How to make a Mermaid sequence diagram",
  path: "/apps/guides/mermaid-sequence-diagram/",
  description:
    "Trace requests and replies, add a second outcome and save a sequence diagram as an SVG.",
};
export const rawGuide = {
  title: "How to convert RAW photos to full-size JPEGs",
  path: "/apps/guides/raw-to-jpeg/",
  description:
    "Export several RAW photos in LightCraft without resizing them and check the JPEG dimensions in Finder.",
};
export const claudeGuide = {
  title: "CLAUDE.md examples you can adapt to your project",
  path: "/apps/guides/claude-md/",
  description:
    "Adapt project instructions for bug fixes, UI work and database changes, then check what Claude Code loaded.",
};
export const ghosttyGuide = {
  path: "/apps/guides/ghostty-split-panes/",
  title: "How to split panes in Ghostty",
  description:
    "Split, switch and close panes using the default Ghostty shortcuts on macOS and Linux.",
};
export const ghosttyThemesGuide = {
  path: "/apps/guides/ghostty-themes/",
  title: "Ghostty themes: visual gallery and configs",
  description:
    "Compare eight built-in Ghostty themes side by side over real code and test output, copy one-line or dark/light configs, and see which theme families appear most in public dotfiles.",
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
export const piGuide = {
  path: "/apps/guides/opencode-vs-pi/",
  title: "OpenCode vs Pi: which coding agent should you use?",
  description:
    "Compare undo, permissions and token use. Try the same coding task in both agents and check what actually changed on disk.",
};
export const dockerGuide = {
  path: "/apps/guides/open-webui-docker/",
  title: "How to run Open WebUI in Docker",
  description:
    "Start Open WebUI on your Mac with docker run, connect a model and keep your chats in a Docker volume.",
};
export const taskGuides = [
  ghosttyThemesGuide,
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
