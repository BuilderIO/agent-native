import { sharedEntry } from "./guides/comparisons";
import type { FeatureGrid } from "./store-photo-report-data";
const groups: Partial<Record<string, FeatureGrid>> = {
  miro: {
    apps: ["Miro", "Excalidraw", "Mermaid Live Editor"],
    rows: [
      {
        name: "Sticky notes", // i18n-ignore: English editorial edition only.
        values: ["verified", "partial", "missing"],
        note: "Miro can sort notes by author or color. In Excalidraw, you can make a note with a rectangle and text, then arrange it by hand. Mermaid is for diagrams written as text.",
        sources: [
          "https://miro.com/whiteboard/",
          "https://github.com/excalidraw/excalidraw",
          "https://mermaid.js.org/intro/",
        ],
        id: "sticky-notes",
      },
      {
        name: "Live collaboration", // i18n-ignore: English editorial edition only.
        values: ["verified", "verified", "missing"],
        note: "Miro and hosted Excalidraw support live editing. On a regular Miro Free board, visitors with a public link can only view. Visitor editing requires a paid or Education plan. A Mermaid Live Editor link opens a separate copy.",
        sources: [
          "https://help.miro.com/hc/en-us/articles/360012524559-Collaboration-with-Visitors",
          "https://github.com/excalidraw/excalidraw",
          "https://github.com/mermaid-js/mermaid-live-editor",
        ],
        id: "live-collaboration",
      },
      {
        name: "Timed voting", // i18n-ignore: English editorial edition only.
        values: ["verified", "missing", "missing"],
        note: "Miro includes voting on Starter, Business, Enterprise and Education plans. Drawing dots in Excalidraw won’t give you a timed poll.",
        sources: [
          "https://help.miro.com/hc/en-us/articles/360017572274-Voting",
          "https://github.com/excalidraw/excalidraw",
          "https://github.com/mermaid-js/mermaid-live-editor",
        ],
        id: "timed-voting",
      },
      {
        name: "Automatic layout", // i18n-ignore: English editorial edition only.
        values: ["verified", "mod", "verified"],
        note: "Miro aligns and distributes items. Tidy diagram arranges connected shapes in Excalidraw. Mermaid lays out the graph as you type.",
        sources: [
          "https://help.miro.com/hc/en-us/articles/360017730973-Structuring-board-content",
          "/apps/mods/excalidraw-tidy-diagram/",
          "https://mermaid.js.org/intro/",
        ],
        id: "automatic-layout",
        mod: "Tidy diagram",
      },
      {
        name: "Mermaid editing", // i18n-ignore: English editorial edition only.
        values: ["verified", "partial", "verified"],
        note: "Miro keeps supported edits in sync with the Mermaid code until you switch to free-form editing. Excalidraw converts the code to independent shapes.",
        sources: [
          "https://help.miro.com/hc/en-us/articles/7004628130962-Create-Mermaid-diagrams",
          "https://github.com/excalidraw/mermaid-to-excalidraw",
          "https://mermaid.js.org/intro/",
        ],
        id: "mermaid-editing",
      },
      {
        name: "SVG export", // i18n-ignore: English editorial edition only.
        values: ["verified", "verified", "verified"],
        note: "Miro offers SVG on Starter, Business, Enterprise and Education plans. Both open-source libraries exported SVG in our test.",
        sources: [
          "https://help.miro.com/hc/en-us/articles/360017572754-How-to-export-your-board",
          "https://github.com/excalidraw/excalidraw",
          "https://github.com/mermaid-js/mermaid-live-editor",
        ],
        id: "svg-export",
      },
      {
        name: "Editable backups", // i18n-ignore: English editorial edition only.
        values: ["verified", "verified", "verified"],
        note: "Miro limits board backups to eligible roles such as owners and co-owners on paid and Education plans. Save an .excalidraw file or keep the Mermaid text in version control.",
        sources: [
          "https://help.miro.com/hc/en-us/articles/360017572774-How-to-save-board-backup",
          "https://github.com/excalidraw/excalidraw",
          "https://mermaid.js.org/intro/",
        ],
        id: "editable-backups",
      },
      {
        name: "Self-hosting", // i18n-ignore: English editorial edition only.
        values: ["missing", "verified", "verified"],
        note: "Run the Excalidraw editor yourself or use Mermaid Live Editor’s Docker image. Live collaboration needs additional infrastructure.",
        sources: [
          "https://help.miro.com/hc/en-us/articles/360017731553-System-requirements",
          "https://plus.excalidraw.com/docs/self-hosting/excalidraw-open-source-selfhosting",
          "https://github.com/mermaid-js/mermaid-live-editor",
        ],
        id: "self-hosting",
      },
      {
        name: "Customize the source", // i18n-ignore: English editorial edition only.
        values: ["missing", "verified", "verified"],
        note: "Miro offers an SDK. Excalidraw and Mermaid Live Editor also let you change the editor itself.",
        sources: [
          "https://developers.miro.com/docs/miro-web-sdk-introduction",
          "https://github.com/excalidraw/excalidraw",
          "https://github.com/mermaid-js/mermaid-live-editor",
        ],
        id: "customize-the-source",
      },
    ],
  },
  "vs-code": {
    apps: ["VS Code", "VS Code (OSS)", "Lapce", "CodeEdit", "Zed"],
    rows: [
      {
        name: "Extensions",
        values: ["verified", "verified", "verified", "partial", "verified"],
        note: "VS Code uses Microsoft’s Marketplace. The VS Code (OSS) build here runs through code-server and uses Open VSX. Lapce and Zed have their own catalogs. CodeEdit 0.3.6 can activate compatible macOS extensions. We couldn’t verify a catalog for browsing them.",
        sources: [
          "https://code.visualstudio.com/docs/configure/extensions/extension-marketplace",
          "https://coder.com/docs/code-server/FAQ",
          "https://lapce.dev",
          "https://github.com/CodeEditApp/CodeEdit/blob/05704cb7d2b19892ffcb9742b0ab3cc6116af165/CodeEdit/Features/Extensions/ExtensionsListView.swift#L15-L45",
          "https://zed.dev/docs/extensions",
        ],
        id: "extensions",
      },
      {
        name: "Debugging",
        values: ["verified", "verified", "partial", "missing", "verified"],
        note: "VS Code includes JavaScript debugging. Open VSX lists a Python debugger. Lapce’s LLDB plugin needs a separate debugger executable. CodeEdit 0.3.6 shows task output in its Debug Console but lacks breakpoints and stepping. Zed ships debug adapters.",
        sources: [
          "https://code.visualstudio.com/docs/debugtest/debugging",
          "https://open-vsx.org/extension/ms-python/debugpy",
          "https://github.com/lapce/lapce-lldb",
          "https://github.com/CodeEditApp/CodeEdit/blob/05704cb7d2b19892ffcb9742b0ab3cc6116af165/CodeEdit/Features/UtilityArea/DebugUtility/UtilityAreaDebugView.swift#L46-L93",
          "https://zed.dev/docs/debugger",
        ],
        id: "debugging",
      },
      {
        name: "Live collaboration", // i18n-ignore: English editorial edition only.
        values: ["verified", "verified", "missing", "missing", "verified"],
        note: "Use Live Share in VS Code or CodeTogether in VS Code (OSS). Zed includes project sharing. Lapce 0.4.6 and CodeEdit 0.3.6 lack live co-editing.",
        sources: [
          "https://learn.microsoft.com/en-us/visualstudio/liveshare/faq",
          "https://coder.com/docs/code-server/collaboration",
          "https://github.com/lapce/lapce/issues/2259",
          "https://github.com/CodeEditApp/CodeEdit/blob/05704cb7d2b19892ffcb9742b0ab3cc6116af165/CodeEdit/Features/Documents/WorkspaceDocument/WorkspaceDocument.swift#L133-L175",
          "https://zed.dev/docs/collaboration/overview",
        ],
        id: "live-collaboration",
      },
      {
        name: "AI assistance", // i18n-ignore: English editorial edition only.
        values: ["verified", "verified", "partial", "missing", "verified"],
        note: "VS Code has Copilot, VS Code (OSS) offers Continue, and Zed has an agent panel. Lapce 0.4.6 supports inline suggestions through plugins. Its catalog lists an unofficial Copilot plugin without chat. We haven’t tested its current sign-in flow. CodeEdit 0.3.6 lacks an AI assistant.",
        sources: [
          "https://code.visualstudio.com/docs/setup/copilot/",
          "https://open-vsx.org/extension/Continue/continue",
          "https://github.com/MinusGix/lapce-copilot",
          "https://github.com/CodeEditApp/CodeEdit/issues/1182",
          "https://zed.dev/docs/ai/overview",
        ],
        id: "ai-assistance",
      },
      {
        name: "Vim controls", // i18n-ignore: English editorial edition only.
        values: ["verified", "verified", "verified", "missing", "verified"],
        note: "Use VSCodeVim in either VS Code edition. Lapce and Zed include modal editing. CodeEdit 0.3.6 has no Vim mode.",
        sources: [
          "https://marketplace.visualstudio.com/items?itemName=vscodevim.vim",
          "https://open-vsx.org/extension/vscodevim/vim",
          "https://lapce.dev",
          "https://github.com/CodeEditApp/CodeEdit/issues/306",
          "https://zed.dev/docs/vim",
        ],
        id: "vim-controls",
      },
      {
        name: "Integrated terminal", // i18n-ignore: English editorial edition only.
        values: ["verified", "verified", "verified", "verified", "verified"],
        note: "All five can run shell commands. The terminal in VS Code (OSS) runs where code-server is hosted.",
        sources: [
          "https://code.visualstudio.com/docs/terminal/basics",
          "https://coder.com/docs/workspaces/workspace-access/code-server",
          "https://lapce.dev",
          "https://github.com/CodeEditApp/CodeEdit/releases",
          "https://zed.dev/docs/terminal",
        ],
        id: "integrated-terminal",
      },
      {
        name: "Git history or changes", // i18n-ignore: English editorial edition only.
        values: ["verified", "verified", "verified", "verified", "verified"],
        note: "Both VS Code editions include Source Control. Lapce offers a commit panel, CodeEdit shows file history, and Zed has a Git panel.",
        sources: [
          "https://code.visualstudio.com/docs/sourcecontrol/overview",
          "https://github.com/coder/code-server",
          "https://github.com/lapce/lapce/blob/master/lapce-app/src/panel/source_control_view.rs",
          "https://github.com/CodeEditApp/CodeEdit/releases",
          "https://zed.dev/docs/git",
        ],
        id: "git-history-or-changes",
      },
      {
        name: "Remote development", // i18n-ignore: English editorial edition only.
        values: ["verified", "verified", "verified", "missing", "verified"],
        note: "Use Remote SSH in VS Code. VS Code (OSS) can run on a remote host. Lapce and Zed support remote projects directly. CodeEdit 0.3.6 opens local workspaces and lacks a remote development connection.",
        sources: [
          "https://code.visualstudio.com/docs/remote/ssh",
          "https://github.com/coder/code-server",
          "https://lapce.dev",
          "https://github.com/CodeEditApp/CodeEdit/issues/311",
          "https://zed.dev/docs/remote-development",
        ],
        id: "remote-development",
      },
      {
        name: "Customize the source", // i18n-ignore: English editorial edition only.
        values: ["partial", "verified", "verified", "verified", "verified"],
        note: "Microsoft publishes the open-source core. Parts of the branded VS Code distribution remain proprietary. The other editors publish their editor source.",
        sources: [
          "https://github.com/microsoft/vscode",
          "https://github.com/coder/code-server",
          "https://github.com/lapce/lapce",
          "https://github.com/CodeEditApp/CodeEdit",
          "https://github.com/zed-industries/zed",
        ],
        id: "customize-the-source",
      },
    ],
  },
};
export function groupReport(slug: string) {
  return sharedEntry(groups, slug);
}
