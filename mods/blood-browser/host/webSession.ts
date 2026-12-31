import { ipcMain } from "electron";

import { destination } from "./network";
import { openSite, type Gesture } from "./online";
import { dependencies } from "./permissions";
type Session = {
  abort: AbortController;
  site?: Awaited<ReturnType<typeof openSite>>;
  timeout?: NodeJS.Timeout;
};
export function webSession(
  check: (event: Electron.IpcMainInvokeEvent) => void,
) {
  const sessions = new Map<number, Session>();
  const grants = new Map<string, boolean>();
  function stop(id: number) {
    const s = sessions.get(id);
    if (!s) return;
    sessions.delete(id);
    clearTimeout(s.timeout);
    s.site?.close();
    s.abort.abort();
  }
  function revoke() {
    grants.clear();
    stop(0);
    stop(1);
  }
  ipcMain.handle("trust", (e, url: string, extra: boolean) => {
    check(e);
    const site = destination(url);
    grants.set(site.origin, extra === true && dependencies(site).length > 0);
  });
  ipcMain.handle("web-stop", (e, id: number) => {
    check(e);
    if (id === -1) revoke();
    else stop(id);
  });
  ipcMain.handle(
    "web-load",
    async (e, id: number, url: string, width: number, height: number) => {
      check(e);
      if (id !== 0 && id !== 1) return null;
      stop(id);
      if (
        !Number.isInteger(width) ||
        width < 240 ||
        width > 1800 ||
        !Number.isInteger(height) ||
        height < 160 ||
        height > 1200
      )
        return null;
      const s: Session = { abort: new AbortController() };
      sessions.set(id, s);
      try {
        if (!grants.has(destination(url).origin)) throw Error();
        s.timeout = setTimeout(() => {
          if (sessions.get(id) === s) stop(id);
        }, 18000);
        s.site = await openSite(
          url,
          width,
          height,
          s.abort.signal,
          grants.get(destination(url).origin),
        );
        const frame = await s.site.paint();
        clearTimeout(s.timeout);
        s.timeout = setTimeout(() => {
          if (sessions.get(id) === s) stop(id);
        }, 300000);
        return frame;
      } catch {
        if (sessions.get(id) === s) stop(id);
        return null;
      }
    },
  );
  ipcMain.handle("web-input", async (e, id: number, action: Gesture) => {
    check(e);
    const s = sessions.get(id);
    try {
      if (!s?.site) return null;
      return await s.site.paint(action);
    } catch {
      if (sessions.get(id) === s) stop(id);
      return null;
    }
  });
  return revoke;
}
