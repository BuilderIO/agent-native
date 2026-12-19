// English editorial comparisons. Keep sources aligned with the products in each row.
export type GroupReportData = {
  apps: string[];
  rows: { name: string; values: string[]; note: string; sources: string[] }[];
};
const groups: Partial<Record<string, GroupReportData>> = {
  miro: {
    apps: ["Miro", "Excalidraw", "Mermaid Live Editor"],
    rows: [
      {
        name: "Brainstorm ideas",
        values: [
          "Sortable sticky notes",
          "Sticky notes and sketches",
          "Text diagram",
        ],
        note: "Miro can group notes by author or color, while Excalidraw lets you arrange them by hand.",
        sources: [
          "https://miro.com/whiteboard/",
          "https://github.com/excalidraw/excalidraw",
          "https://mermaid.js.org/intro/",
        ],
      },
      {
        name: "Work together",
        values: [
          "Live board and comments",
          "Live drawing session",
          "Share an editor link",
        ],
        note: "A Mermaid link gives teammates a diagram to edit separately.",
        sources: [
          "https://miro.com/whiteboard/",
          "https://github.com/excalidraw/excalidraw",
          "https://github.com/mermaid-js/mermaid-live-editor",
        ],
      },
      {
        name: "Vote on ideas",
        values: ["Timed on eligible plans", "Draw dots", "Use a separate poll"],
        note: "Miro includes voting on paid and Education plans, while hand-drawn votes are visible to everyone.",
        sources: [
          "https://help.miro.com/hc/en-us/articles/360017572274-Voting",
          "https://github.com/excalidraw/excalidraw",
          "https://github.com/mermaid-js/mermaid-live-editor",
        ],
      },
      {
        name: "Lay out a diagram",
        values: ["Drag shapes", "Draw or drag", "Automatic layout"],
        note: "Mermaid places boxes and arrows based on the connections you describe.",
        sources: [
          "https://miro.com/whiteboard/",
          "https://github.com/excalidraw/excalidraw",
          "https://mermaid.js.org/intro/",
        ],
      },
      {
        name: "Edit a Mermaid flowchart",
        values: [
          "Edit shapes or code",
          "Convert to shapes",
          "Edit code directly",
        ],
        note: "Miro keeps the code in sync until you switch to free-form editing. Excalidraw converts the diagram into individual shapes.",
        sources: [
          "https://help.miro.com/hc/en-us/articles/7004628130962-Create-Mermaid-diagrams",
          "https://github.com/excalidraw/mermaid-to-excalidraw",
          "https://mermaid.js.org/intro/",
        ],
      },
      {
        name: "Export an image",
        values: ["JPG, PDF, SVG by plan", "PNG, SVG", "PNG, SVG"],
        note: "Miro’s export quality and formats depend on your plan and device.",
        sources: [
          "https://help.miro.com/hc/en-us/articles/360017572754-How-to-export-your-board",
          "https://github.com/excalidraw/excalidraw",
          "https://github.com/mermaid-js/mermaid-live-editor",
        ],
      },
      {
        name: "Keep an editable copy",
        values: [
          ".rtb on eligible plans",
          ".excalidraw file",
          ".mmd text file",
        ],
        note: "Miro offers board backups on paid and Education plans, while Mermaid text can live alongside your docs.",
        sources: [
          "https://help.miro.com/hc/en-us/articles/360017572774-How-to-save-board-backup",
          "https://github.com/excalidraw/excalidraw",
          "https://mermaid.js.org/intro/",
        ],
      },
      {
        name: "Host it yourself",
        values: ["Cloud only", "Open-source editor", "Docker image"],
        note: "You can run either open-source editor on your own server.",
        sources: [
          "https://help.miro.com/hc/en-us/articles/360017731553-System-requirements",
          "https://plus.excalidraw.com/docs/self-hosting/excalidraw-open-source-selfhosting",
          "https://github.com/mermaid-js/mermaid-live-editor",
        ],
      },
      {
        name: "Customize the source",
        values: [
          "Web SDK and API",
          "React component or source",
          "Edit the source",
        ],
        note: "Excalidraw and Mermaid Live Editor both publish their source under the MIT license.",
        sources: [
          "https://developers.miro.com/docs/miro-web-sdk-introduction",
          "https://github.com/excalidraw/excalidraw",
          "https://github.com/mermaid-js/mermaid-live-editor",
        ],
      },
    ],
  },
  "vs-code": {
    apps: ["VS Code", "VS Code (Open Source)", "Lapce", "CodeEdit", "Zed"],
    rows: [
      {
        name: "Find extensions",
        values: [
          "Visual Studio Marketplace",
          "Open VSX",
          "Lapce Plugins",
          "Extension API planned",
          "Zed Extensions",
        ],
        note: "VS Code (Open Source) runs code-server here. Search Open VSX for each extension you depend on and check its publisher before switching.",
        sources: [
          "https://code.visualstudio.com/docs/configure/extensions/extension-marketplace",
          "https://coder.com/docs/code-server/FAQ",
          "https://lapce.dev",
          "https://github.com/CodeEditApp/CodeEdit/issues/76",
          "https://zed.dev/docs/extensions",
        ],
      },
      {
        name: "Debug code",
        values: [
          "Built-in JavaScript debugger",
          "Python Debugger extension",
          "LLDB plugin",
          "Listed by CodeEdit",
          "Built-in debug adapters",
        ],
        note: "These are examples, so check support for the language you use.",
        sources: [
          "https://code.visualstudio.com/docs/debugtest/debugging",
          "https://open-vsx.org/extension/ms-python/debugpy",
          "https://github.com/lapce/lapce-lldb",
          "https://github.com/CodeEditApp/CodeEdit",
          "https://zed.dev/docs/debugger",
        ],
      },
      {
        name: "Edit together live",
        values: [
          "Live Share (maintenance mode)",
          "CodeTogether extension",
          "Unverified",
          "Unverified",
          "Built-in project sharing",
        ],
        note: "Zed lets collaborators follow each other’s cursors in a shared project.",
        sources: [
          "https://learn.microsoft.com/en-us/visualstudio/liveshare/faq",
          "https://coder.com/docs/code-server/collaboration",
          "",
          "",
          "https://zed.dev/docs/collaboration/overview",
        ],
      },
      {
        name: "Get AI assistance",
        values: [
          "GitHub Copilot",
          "Continue extension",
          "Experimental Copilot support",
          "Unverified",
          "Agent Panel",
        ],
        note: "Some assistants require a separate account or model provider.",
        sources: [
          "https://code.visualstudio.com/docs/setup/copilot/",
          "https://open-vsx.org/extension/Continue/continue",
          "https://github.com/lapce/lapce/releases",
          "",
          "https://zed.dev/docs/ai/overview",
        ],
      },
      {
        name: "Use Vim commands",
        values: [
          "VSCodeVim extension",
          "VSCodeVim extension",
          "Built-in modal editing",
          "Unverified",
          "Built-in Vim mode",
        ],
        note: "Lapce and Zed let you enable modal editing without installing a plugin.",
        sources: [
          "https://marketplace.visualstudio.com/items?itemName=vscodevim.vim",
          "https://open-vsx.org/extension/vscodevim/vim",
          "https://lapce.dev",
          "",
          "https://zed.dev/docs/vim",
        ],
      },
      {
        name: "Run shell commands",
        values: [
          "Integrated terminal",
          "Server terminal",
          "Workspace terminal",
          "Terminal tabs",
          "Integrated terminal",
        ],
        note: "The code-server terminal runs commands wherever the server is hosted.",
        sources: [
          "https://code.visualstudio.com/docs/terminal/basics",
          "https://coder.com/docs/workspaces/workspace-access/code-server",
          "https://lapce.dev",
          "https://github.com/CodeEditApp/CodeEdit/releases",
          "https://zed.dev/docs/terminal",
        ],
      },
      {
        name: "Work with Git",
        values: [
          "Source Control view",
          "Source Control view",
          "Commit panel",
          "History inspector",
          "Git panel",
        ],
        note: "CodeEdit’s history inspector shows past commits for a file.",
        sources: [
          "https://code.visualstudio.com/docs/sourcecontrol/overview",
          "https://github.com/coder/code-server",
          "https://github.com/lapce/lapce/blob/master/lapce-app/src/panel/source_control_view.rs",
          "https://github.com/CodeEditApp/CodeEdit/releases",
          "https://zed.dev/docs/git",
        ],
      },
      {
        name: "Open remote projects",
        values: [
          "Remote SSH extension",
          "Browser connection",
          "Built-in remote development",
          "Unverified",
          "Built-in SSH",
        ],
        note: "With code-server, the remote machine hosts the editor itself.",
        sources: [
          "https://code.visualstudio.com/docs/remote/ssh",
          "https://github.com/coder/code-server",
          "https://lapce.dev",
          "",
          "https://zed.dev/docs/remote-development",
        ],
      },
      {
        name: "Customize editor source",
        values: [
          "Code OSS core",
          "code-server source",
          "Rust source",
          "Swift source",
          "Rust source",
        ],
        note: "Microsoft’s public repository contains the open-source core of its branded editor.",
        sources: [
          "https://github.com/microsoft/vscode",
          "https://github.com/coder/code-server",
          "https://github.com/lapce/lapce",
          "https://github.com/CodeEditApp/CodeEdit",
          "https://github.com/zed-industries/zed",
        ],
      },
    ],
  },
};
export function groupReport(slug: string) {
  return groups[slug];
}
