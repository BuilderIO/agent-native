const ext = globalThis.browser ?? globalThis.chrome;
const hasPromiseRuntime = Boolean(globalThis.browser?.runtime?.onMessage);
const pending = new Map();

function replyAsync(promise, sendResponse) {
  if (hasPromiseRuntime) return promise;
  promise.then(
    (value) => sendResponse(value),
    () => sendResponse(null),
  );
  return true;
}

if (ext.sidebarAction) {
  ext.sidebarAction
    .setPanel({ panel: "https://labs.agent-native.com/" })
    .catch(() => {
      // The bundled panel still provides a link if the browser disallows remote sidebars.
    });
}

ext.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (sender.id !== ext.runtime.id) return;
  if (
    message?.type === "take-selection" &&
    sender.tab &&
    sender.frameId === 0 &&
    sender.url?.split("#")[0] === ext.runtime.getURL("popup.html")
  ) {
    const text = pending.get(sender.tab?.id);
    pending.delete(sender.tab?.id);
    return replyAsync(Promise.resolve(text ?? null), sendResponse);
  }
  if (
    message?.type !== "review-selection" ||
    !sender.tab ||
    sender.tab.incognito ||
    sender.frameId !== 0 ||
    !/^https?:\/\//.test(sender.url ?? "") ||
    typeof message.text !== "string" ||
    !message.text.trim() ||
    message.text.length > 24000
  ) {
    return;
  }
  return replyAsync(
    (async () => {
      // Keep the selection out of URLs, local storage, and unrelated extension pages.
      const review = await ext.tabs.create({
        active: false,
        windowId: sender.tab.windowId,
      });
      pending.set(review.id, message.text);
      setTimeout(() => pending.delete(review.id), 30000);
      try {
        await ext.tabs.update(review.id, {
          url: ext.runtime.getURL("popup.html#review"),
          active: true,
        });
        return true;
      } catch (error) {
        pending.delete(review.id);
        throw error;
      }
    })(),
    sendResponse,
  );
});

ext.tabs.onRemoved.addListener((id) => pending.delete(id));
