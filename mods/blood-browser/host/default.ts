import type { Host } from "./ui";
export function mount(root: HTMLElement, host: Host) {
  const controller = new AbortController();
  const shell = document.createElement("div");
  shell.className = "guide-shell";
  const strip = document.createElement("div");
  strip.className = "guide-strip";
  const nav = document.createElement("form");
  const address = document.createElement("input");
  address.spellcheck = false;
  address.setAttribute("aria-label", "Address");
  const button = (title: string, label: string, click: () => void) => {
    const b = document.createElement("button");
    b.textContent = label;
    b.title = title;
    b.setAttribute("aria-label", title);
    b.type = "button";
    b.onclick = click;
    return b;
  };
  const back = button("Back", "←", host.back),
    forward = button("Forward", "→", host.forward),
    reload = button("Reload", "↻", host.reload);
  const list = document.createElement("datalist");
  list.id = "pages";
  address.setAttribute("list", "pages");
  for (const p of host.getState().pages) {
    const option = document.createElement("option");
    option.value = p.url;
    option.label = p.title;
    list.append(option);
  }
  nav.onsubmit = (e) => {
    e.preventDefault();
    const value = address.value.trim();
    address.blur();
    host.navigate(value);
  };
  address.onfocus = () => address.select();
  function current(s: ReturnType<Host["getState"]>) {
    const tab = s.tabs.find((t) => s.activeId === t.id);
    if (!tab) throw new Error("Missing active tab");
    return tab;
  }
  address.onblur = () => {
    address.value = current(host.getState()).url;
  };
  const write = button("Edit an article", "Write", () =>
    window.dispatchEvent(new Event("blood-article")),
  );
  nav.append(back, forward, reload, address, list, write);
  shell.append(strip, nav, host.viewport);
  root.append(shell);
  function draw(state: ReturnType<Host["getState"]>) {
    const t = current(state);
    if (document.activeElement !== address) address.value = t.url;
    back.disabled = !t.canGoBack;
    forward.disabled = !t.canGoForward;
    strip.replaceChildren(
      ...state.tabs.map((tab) => {
        const item = document.createElement("div");
        const title = button(tab.title, tab.title, () => host.activate(tab.id));
        item.classList.toggle("selected", tab.id === t.id);
        item.append(
          title,
          button("Close " + tab.title, "×", () => host.close(tab.id)),
        );
        return item;
      }),
      button("New tab", "+", () => {
        host.newTab();
        address.focus();
      }),
    );
    strip
      .querySelector(".selected")
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
  draw(host.getState());
  const off = host.subscribe(draw);
  window.addEventListener(
    "blood-focus-location",
    () => {
      address.focus();
      address.select();
    },
    { signal: controller.signal },
  );
  window.addEventListener(
    "keydown",
    (event) => {
      if (document.querySelector("dialog[open]")) return;
      if (event.key === "Escape") address.blur();
      if (!event.metaKey) return;
      const key = event.key.toLowerCase();
      if (key === "t") {
        if (event.shiftKey) host.reopen();
        else {
          host.newTab();
          address.focus();
        }
      } else if (key === "w") host.close(host.getState().activeId);
      else if (key === "r") host.reload();
      else if (key === "[") host.back();
      else if (key === "]") host.forward();
      else return;
      event.preventDefault();
    },
    { signal: controller.signal },
  );
  return () => {
    controller.abort();
    off();
    shell.remove();
  };
}
