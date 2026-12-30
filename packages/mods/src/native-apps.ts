// Source mods for these apps are built on the person's own computer with
// `npx an-mod`. Desktop can't install them. The website reads this list too, so
// keep it free of Node imports.
export const nativeApps = [
  {
    id: "dbgate",
    name: "DbGate",
    repo: "dbgate/dbgate",
    base: "a2b36ee098b586811c89d5dcbe454c44023ee389",
  },
  {
    id: "ghostty",
    name: "Ghostty",
    repo: "ghostty-org/ghostty",
    base: "83fb95624b0439ee660c2679b43b38c8b63769cd",
  },
  {
    id: "vscode",
    name: "VS Code",
    aliases: ["VS Code", "Visual Studio Code"],
    repo: "microsoft/vscode",
    base: "5333c1dd678257d8b3d71cbd683e0923ad2d3d0d",
  },
  {
    id: "zed",
    name: "Zed",
    repo: "zed-industries/zed",
    base: "3b41dc26161f439597e42a189131869c46775d8c",
  },
];
