(() => {
  if (globalThis.browserToolsEnabled?.linkScrolling === false) return;
  const { runtime, tabs, storage, scripting } = browser;
  const key = "browserTools.scrollPair";
  // Recover after MV3 suspension without reading storage on every scroll frame.
  let active;
  const current = () =>
    (active ??= storage.session.get(key).then((data) => data[key]));
  const send = (id, message) => tabs.sendMessage(id, message, { frameId: 0 });

  function follow(token) {
    const root = document.scrollingElement;
    if (!root) return null;
    const range = () => root.scrollHeight - root.clientHeight;
    const position = () => Math.min(1, Math.max(0, root.scrollTop / range()));
    let applied = null;
    let frame;
    function scroll() {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = null;
        if (root.scrollTop === applied || range() <= 0) return;
        applied = null;
        browser.runtime
          .sendMessage({ type: "scroll", token, position: position() })
          .catch(stop);
      });
    }
    function receive(message) {
      if (message.token !== token) return;
      if (message.type === "stop") return stop();
      if (message.type !== "align" || range() <= 0) return;
      root.scrollTo({ top: range() * message.position, behavior: "instant" });
      // Compare the actual rounded offset so a reflected scroll can't bounce back.
      applied = root.scrollTop;
    }
    function stop() {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", scroll);
      window.removeEventListener("pagehide", leave);
      browser.runtime.onMessage.removeListener(receive);
    }
    function leave() {
      stop();
      browser.runtime.sendMessage({ type: "leave", token }).catch(() => {});
    }
    window.addEventListener("pagehide", leave);
    window.addEventListener("scroll", scroll, { passive: true });
    browser.runtime.onMessage.addListener(receive);
    return range() > 0 ? position() : 0;
  }

  async function stop(pair) {
    if (!pair || (await current())?.token !== pair.token) return;
    active = Promise.resolve(undefined);
    await storage.session.remove(key);
    await Promise.allSettled(
      pair.ids.map((id) => send(id, { type: "stop", token: pair.token })),
    );
  }

  async function link({ ids, urls }) {
    const [first, second] = await Promise.all(ids.map((id) => tabs.get(id)));
    if (
      ids.length !== 2 ||
      ids[0] === ids[1] ||
      first.windowId !== second.windowId ||
      [first, second].some(
        (tab, i) =>
          tab.incognito || !/^https?:\/\//.test(tab.url) || tab.url !== urls[i],
      )
    )
      throw new Error("Choose two open web pages in this window.");
    await stop(await current());
    const token = crypto.randomUUID();
    const pair = { ids, token };
    await storage.session.set({ [key]: pair });
    active = Promise.resolve(pair);
    try {
      const positions = [];
      for (const tabId of ids) {
        const [frame] = await scripting.executeScript({
          target: { tabId },
          func: follow,
          args: [token],
        });
        if (!Number.isFinite(frame?.result))
          throw new Error("Page unavailable");
        positions.push(frame.result);
      }
      await send(second.id, { type: "align", token, position: positions[0] });
    } catch {
      await stop(pair);
      throw new Error("Can’t link these pages. Choose two regular web pages.");
    }
  }

  async function forward(message, id) {
    const pair = await current();
    if (!pair || pair.token !== message.token || !pair.ids.includes(id)) return;
    if (message.type === "leave") return stop(pair);
    const position = message.position;
    if (!Number.isFinite(position) || position < 0 || position > 1) return;
    const other = pair.ids.find((item) => item !== id);
    await send(other, { type: "align", token: pair.token, position }).catch(
      () => stop(pair),
    );
  }
  runtime.onMessage.addListener((message, sender) => {
    if (sender.id !== runtime.id) return;
    if (sender.url === runtime.getURL("popup.html")) {
      if (message.type === "linked") return current().then((pair) => pair?.ids);
      if (message.type === "link") return link(message);
      if (message.type === "unlink") return current().then(stop);
    }
    if (
      sender.frameId === 0 &&
      sender.tab &&
      !sender.tab.incognito &&
      (message.type === "scroll" || message.type === "leave")
    )
      return forward(message, sender.tab.id);
  });
  tabs.onRemoved.addListener(async (id) => {
    const pair = await current();
    if (pair?.ids.includes(id)) await stop(pair);
  });
})();
