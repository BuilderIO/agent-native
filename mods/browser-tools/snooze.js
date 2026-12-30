(() => {
  if (globalThis.browserToolsEnabled?.snooze === false) return;
  const { alarms, runtime, sessions, storage, tabs, windows } = browser;
  const key = "browserTools.snoozed";
  const alarmName = (entry) => key + "." + entry.id;
  const read = async () => (await storage.local.get(key))[key] ?? [];
  const save = (entries) => storage.local.set({ [key]: entries });

  // Alarm delivery and a manual wake can race across windows.
  let queue = Promise.resolve();
  function serialize(action) {
    const result = queue.then(action);
    queue = result.catch(() => {});
    return result;
  }

  const closedTabs = async () =>
    (await sessions.getRecentlyClosed()).flatMap(({ tab }) =>
      tab ? [tab] : [],
    );

  async function snooze({ tabId, url, when }) {
    const tab = await tabs.get(tabId);
    if (
      !tab.active ||
      tab.incognito ||
      tab.pinned ||
      tab.url !== url ||
      !/^https?:\/\//.test(url)
    )
      throw new Error("Choose an unpinned web page to snooze.");
    if (!Number.isFinite(when) || when <= Date.now())
      throw new Error("Choose a future time.");

    const entries = await read();
    const entry = {
      id: crypto.randomUUID(),
      title: tab.title || new URL(url).hostname,
      url,
      windowId: tab.windowId,
      index: tab.index,
      when,
    };
    const previous = await closedTabs();
    const siblings = await tabs.query({ windowId: tab.windowId });
    await save([...entries, entry]);
    try {
      await alarms.create(alarmName(entry), { when });
      if (siblings.length === 1)
        await tabs.create({ windowId: tab.windowId, active: false });
      await tabs.remove(tabId);
    } catch (error) {
      await save(entries);
      await alarms.clear(alarmName(entry));
      throw error;
    }
    // Zen stores the workspace and container in the closed tab's session.
    const closed = (await closedTabs()).find(
      (item) =>
        item.url === url &&
        item.windowId === tab.windowId &&
        !previous.some((old) => old.sessionId === item.sessionId),
    );
    if (closed?.sessionId)
      await save([...entries, { ...entry, sessionId: closed.sessionId }]);
  }

  async function wake(id) {
    const entries = await read();
    const entry = entries.find((item) => item.id === id);
    if (!entry) return;
    try {
      const session =
        entry.sessionId &&
        (await closedTabs()).find(
          (tab) =>
            tab.sessionId === entry.sessionId &&
            tab.url === entry.url &&
            !tab.incognito,
        );
      if (session) {
        await sessions.restore(session.sessionId);
      } else {
        const regular = (
          await windows.getAll({ windowTypes: ["normal"] })
        ).filter((win) => !win.incognito);
        const target =
          regular.find((win) => win.id === entry.windowId) ?? regular[0];
        if (!target) throw new Error("Open a regular window to wake this tab.");
        await tabs.create({
          windowId: target.id,
          index: entry.index,
          url: entry.url,
        });
      }
    } catch (error) {
      await alarms.create(alarmName(entry), { delayInMinutes: 5 });
      throw error;
    }
    await save(entries.filter((item) => item !== entry));
    await alarms.clear(alarmName(entry));
  }

  function reschedule() {
    return serialize(async () => {
      for (const entry of await read()) {
        await alarms.create(alarmName(entry), {
          when: Math.max(Date.now(), entry.when),
        });
      }
    });
  }
  runtime.onStartup.addListener(reschedule);
  runtime.onInstalled.addListener(reschedule);
  alarms.onAlarm.addListener(({ name }) => {
    if (name.startsWith(key + "."))
      return serialize(() => wake(name.slice(key.length + 1)));
  });
  runtime.onMessage.addListener((message, sender) => {
    if (sender.id !== runtime.id || sender.url !== runtime.getURL("popup.html"))
      return;
    if (message.type === "snoozed") return serialize(read);
    if (message.type === "snooze") return serialize(() => snooze(message));
    if (message.type === "wake") return serialize(() => wake(message.id));
  });
})();
