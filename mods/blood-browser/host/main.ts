import { randomUUID } from "node:crypto";
import {
  mkdtempSync,
  rmdirSync,
  readFileSync,
  existsSync,
  mkdirSync,
} from "node:fs";
import { writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { isAbsolute, join } from "node:path";
import { pathToFileURL } from "node:url";

import {
  app,
  BrowserWindow,
  Menu,
  ipcMain,
  session,
  shell,
  clipboard,
  dialog,
} from "electron";

import { render, compose } from "./engine";
import { links } from "./pages";
import { webSession } from "./webSession";
const {
  variant,
  profile,
  name,
  online = false,
} = JSON.parse(readFileSync(join(__dirname, "package.json"), "utf8"));
app.setName(name);
const managed = process.env.BLOOD_STORE_PROFILE;
if (
  managed !== undefined &&
  (!isAbsolute(managed) ||
    managed !== app.commandLine.getSwitchValue("user-data-dir"))
)
  throw Error("Invalid managed profile");
const enabledMods: string[] = (process.env.BLOOD_STORE_MODS || "")
  .split(",")
  .filter((x) => x === "chrome" || x === "arc-sidebar");
declare const BLOOD_OFFLINE: boolean;
const live =
  typeof BLOOD_OFFLINE === "undefined" && online === true && !managed;
const folder = managed || join(app.getPath("appData"), "Blood Local", profile);
mkdirSync(folder, { recursive: true, mode: 0o700 });
app.setPath("userData", folder);
app.setPath("sessionData", folder);
app.commandLine.appendSwitch("disable-background-networking");
app.commandLine.appendSwitch("host-resolver-rules", "MAP * ~NOTFOUND");
app.commandLine.appendSwitch("disable-sync");
app.commandLine.appendSwitch("use-mock-keychain");
if (!app.requestSingleInstanceLock()) app.quit();
else
  void app.whenReady().then(() => {
    const location = pathToFileURL(join(__dirname, "index.html")).href;
    const layouts = ["default", "chrome", "arc-sidebar"].filter(
      (x) =>
        (!managed || x === "default" || enabledMods.includes(x)) &&
        existsSync(join(__dirname, x + ".js")),
    );
    const win = new BrowserWindow({
      width: 1200,
      height: 850,
      minWidth: 620,
      minHeight: 460,
      title:
        name +
        (live
          ? " · Experimental testing edition"
          : " · Independent offline edition"),
      webPreferences: {
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
        webSecurity: true,
        webviewTag: false,
        preload: join(__dirname, "preload.cjs"),
      },
    });
    const web = win.webContents;
    web.on("page-title-updated", (event) => event.preventDefault());
    app.on("second-instance", () => {
      win.restore();
      win.focus();
    });
    session.defaultSession.setPermissionRequestHandler((_w, _p, cb) =>
      cb(false),
    );
    session.defaultSession.setPermissionCheckHandler(() => false);
    const assets = new Set(
      [
        "index.html",
        "ui.js",
        "common.css",
        ...layouts.flatMap((x) => [x + ".js", x + ".css"]),
      ].map((x) => pathToFileURL(join(__dirname, x)).href),
    );
    session.defaultSession.webRequest.onBeforeRequest((details, cb) =>
      cb({
        cancel:
          !assets.has(details.url) &&
          !(
            details.resourceType === "image" &&
            details.url.startsWith("data:image/")
          ),
      }),
    );
    session.defaultSession.on("will-download", (e) => e.preventDefault());
    web.setWindowOpenHandler(() => ({ action: "deny" }));
    web.on("will-navigate", (e) => e.preventDefault());
    const check = (event: Electron.IpcMainInvokeEvent) => {
      if (
        event.sender !== web ||
        event.senderFrame !== web.mainFrame ||
        event.senderFrame.url !== location
      )
        throw Error("Wrong window");
    };
    ipcMain.handle("init", (e) => {
      check(e);
      return {
        variant: managed ? enabledMods.at(-1) || "default" : variant,
        layouts,
        online: live,
        managed: !!managed,
      };
    });
    ipcMain.handle("security", (e) => {
      check(e);
      return shell.openExternal(
        "https://github.com/context-dot-dev/blood-browser/blob/v0.1.14/SECURITY.md",
      );
    });
    const revokeWeb =
      typeof BLOOD_OFFLINE === "undefined" && live
        ? webSession(check)
        : () => {};
    const tasks = new Map<number, AbortController>();
    ipcMain.handle("render", async (e, pane, url, width, expanded, click) => {
      check(e);
      if (pane !== 0 && pane !== 1) return null;
      tasks.get(pane)?.abort();
      const task = new AbortController();
      tasks.set(pane, task);
      try {
        return await render(url, width, expanded, click, task.signal);
      } catch {
        if (task.signal.aborted) return null;
        return { error: "Blood could not render this page." };
      }
    });
    let latest: Awaited<ReturnType<typeof compose>> | null = null;
    ipcMain.handle("compose", async (e, series, title, body) => {
      check(e);
      latest = null;
      tasks.get(2)?.abort();
      const task = new AbortController();
      tasks.set(2, task);
      try {
        const result = await compose(series, title, body, task.signal);
        if (task.signal.aborted) return null;
        latest = result;
        return result;
      } catch {
        if (task.signal.aborted) return null;
        return {
          error: "Could not render. Use plain text and up to 20 lines.",
        };
      }
    });
    ipcMain.handle("export", async (e, op) => {
      check(e);
      const data = latest;
      if (!data) return "Render the article first.";
      if (op === "copy") {
        clipboard.writeText(data.markdown);
        return "Markdown copied.";
      }
      if (op !== "save") return "Unknown format.";
      const { filePath, canceled } = await dialog.showSaveDialog(win, {
        title: "Save article",
        defaultPath: "Article.png",
        filters: [{ name: "PNG image", extensions: ["png"] }],
      });
      if (canceled || !filePath) return "Save canceled.";
      try {
        await writeFile(filePath, Buffer.from(data.png, "base64"), {
          flag: "wx",
        });
        return "PNG saved.";
      } catch {
        return "Choose a new file name in a writable folder.";
      }
    });
    const send = (type: string, value?: string) =>
      web.send("action", type, value);
    let enabled = false;
    const server = createServer((socket) => {
      socket.setTimeout(3000, () => socket.destroy());
      socket.on("error", () => {});
      socket.once("data", (buffer) => {
        const refuse = () =>
          socket.end('{"error":"Permission denied or invalid request"}\n');
        if (!enabled || buffer.length > 1024) return void refuse();
        let req;
        try {
          req = JSON.parse(buffer.toString());
        } catch {
          return void refuse();
        }
        const op = req?.op,
          target = req?.target;
        if (
          ![
            "inspect",
            "next",
            "read",
            "back",
            "forward",
            "home",
            "garden",
            "studio",
            "notes",
          ].includes(op) ||
          (op !== "inspect" && typeof target !== "string")
        )
          return void refuse();
        const token = randomUUID();
        const respond = (
          event: Electron.IpcMainEvent,
          id: string,
          result: unknown,
        ) => {
          if (event.sender !== web || id !== token) return;
          ipcMain.off("response", respond);
          if (enabled) socket.end(JSON.stringify(result) + "\n");
          else refuse();
        };
        ipcMain.on("response", respond);
        socket.once("close", () => ipcMain.off("response", respond));
        web.send("request", token, op, target);
      });
    });
    server.maxConnections = 4;
    const socketDir =
      managed || Buffer.byteLength(folder) > 86
        ? mkdtempSync("/private/tmp/blood-")
        : folder;
    const socketPath = join(socketDir, "control.sock");
    function revoke() {
      enabled = false;
      if (server.listening) server.close();
      const grant = menu.getMenuItemById("grant");
      if (grant) grant.checked = false;
    }
    server.on("error", () => {
      revoke();
      send(
        "status",
        "Control unavailable. Check that this profile is open only once.",
      );
    });
    const menu = Menu.buildFromTemplate([
      { role: "appMenu" },
      { role: "editMenu" },
      {
        label: live ? "Browser" : "Offline",
        submenu: [
          {
            label: "Focus address",
            accelerator: "Cmd+L",
            click: () => send("location"),
          },
          {
            label: "Write article…",
            accelerator: "Cmd+Shift+E",
            click: () => send("article"),
          },
          { type: "separator" },
          ...links.map((p) => ({
            label: p.title,
            click: () => send("go", p.url),
          })),
          { type: "separator" },
          {
            label: "Show page text",
            accelerator: "Cmd+Shift+U",
            click: () => send("text"),
          },
          {
            label: "Allow local chat control this session",
            type: "checkbox",
            id: "grant",
            click: (item) => {
              if (item.checked) {
                enabled = true;
                server.listen(socketPath, () =>
                  send(
                    "status",
                    "Local apps can read and navigate the visible guide until you revoke access or quit.",
                  ),
                );
              } else {
                revoke();
                send("status", "Local chat control is off.");
              }
            },
          },
          {
            label: "Copy control socket path",
            click: () => clipboard.writeText(socketPath),
          },
        ],
      },
      {
        label: "Window",
        submenu: [
          { role: "minimize" },
          { role: "zoom" },
          { role: "togglefullscreen" },
          { type: "separator" },
          ...layouts.map((x, i) => ({
            label: (
              {
                default: "Default layout",
                chrome: "Chrome style",
                "arc-sidebar": "Arc sidebar",
              } as Record<string, string>
            )[x],
            accelerator: "Cmd+Alt+" + (i + 1),
            click: () => send("layout", x),
          })),
        ],
      },
    ]);
    Menu.setApplicationMenu(menu);
    web.on("did-start-navigation", () => {
      revokeWeb();
      revoke();
    });
    win.on("closed", () => {
      revoke();
      revokeWeb();
      if (socketDir !== folder) {
        try {
          rmdirSync(socketDir);
        } catch {
          console.warn("Could not remove the temporary control directory.");
        }
      }
      for (const task of tasks.values()) task.abort();
      app.quit();
    });
    void win.loadURL(location);
  });
