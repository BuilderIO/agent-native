import { contextBridge, ipcRenderer as ipc } from "electron";
contextBridge.exposeInMainWorld("guide", {
  security: () => ipc.invoke("security"),
  load: (id: number, url: string, width: number, height: number) =>
    ipc.invoke("web-load", id, url, width, height),
  stop: (id: number) => ipc.invoke("web-stop", id),
  input: (id: number, action: unknown) => ipc.invoke("web-input", id, action),
  trust: (url: string, extra: boolean) => ipc.invoke("trust", url, extra),
  compose: (series: string, title: string, body: string) =>
    ipc.invoke("compose", series, title, body),
  exportArticle: (op: string) => ipc.invoke("export", op),
  init: () => ipc.invoke("init"),
  render: (
    pane: number,
    url: string,
    width: number,
    expanded: boolean,
    click: string | null,
  ) => ipc.invoke("render", pane, url, width, expanded, click),
  listen: (
    action: (type: string, value: string) => void,
    request: (op: string, target: string) => Promise<unknown>,
  ) => {
    ipc.on("action", (_, type, value) => action(type, value));
    ipc.on("request", async (_, id, op, target) =>
      ipc.send("response", id, await request(op, target)),
    );
  },
});
