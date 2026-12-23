// Functions that run inside the window. Only armButton does more than read what is on screen.

/** VS Code's button for the panel: in the Agents window, then in the editor. Each has one icon for shown and one for hidden. */
export const panelButton =
  ".action-label:is(.codicon-layout-panel-off, .codicon-layout-panel, .codicon-panel-layout-icon-off, .codicon-panel-layout-icon)";

/** Everything in a title bar that VS Code makes a button: icons, words, the search box, the account. */
export const barButtons = ".frame-button, .action-label, [role='button'], button";

/** Where the title bar, its buttons and every part of the window are, and whether a click would reach Run and the panel's button. */
export function layout([panelSelector, everyButton]) {
  const seen = (el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  };
  const box = (el) => {
    const r = el.getBoundingClientRect();
    return [r.x, r.y, r.width, r.height].map(Math.round);
  };
  const root = document.querySelector(".monaco-workbench");
  const bar = document.querySelector(".part.titlebar");
  const edge = bar.getBoundingClientRect();
  const button = (selector) => {
    const found = [...bar.querySelectorAll(selector)].filter(seen).map((el) => {
      const r = el.getBoundingClientRect();
      const middle = [(r.left + r.right) / 2, (r.top + r.bottom) / 2];
      return {
        point: middle.map(Math.round),
        inside: r.top >= edge.top - 1 && r.bottom <= edge.bottom + 1,
        // Anything else at its middle, even a transparent one, lies over the button.
        reached: (el.closest(".action-item") ?? el).contains(document.elementFromPoint(...middle)),
        usable: !el.closest(".disabled, :disabled"),
      };
    });
    const all = (name) => found.length > 0 && found.every((one) => one[name]);
    return { count: found.length, inside: all("inside"), reached: all("reached"), usable: all("usable"), point: found[0]?.point };
  };
  const icon = (el) => [...el.classList].find((c) => /^codicon-(?!modifier)[a-z-]{2,40}$/.test(c)) ?? "text";
  const within = (r, o) => r.left >= o.left - 1 && r.top >= o.top - 1 && r.right <= o.right + 1 && r.bottom <= o.bottom + 1;
  /** Nothing of it lies outside the bar or behind an edge that cuts it off, and its words fit. */
  const whole = (el) => {
    const r = el.getBoundingClientRect();
    for (let up = el.parentElement; up && up !== bar; up = up.parentElement)
      if (getComputedStyle(up).overflowX !== "visible" && !within(r, up.getBoundingClientRect())) return false;
    const words = [el, ...el.querySelectorAll("*")].filter((one) => {
      const css = getComputedStyle(one);
      return seen(one) && css.display !== "inline" && css.overflowX !== "visible" && one.innerText?.trim();
    });
    return within(r, edge) && words.every((one) => one.scrollWidth <= one.clientWidth + 1);
  };
  const every = [...bar.querySelectorAll(everyButton)]
    .filter(seen)
    .sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left)
    .map((el, i) => {
      const r = el.getBoundingClientRect();
      // Its middle has to be its own. A button that holds smaller ones only needs a free place beside them.
      const places = el.querySelector(everyButton) ? [0.5, 0.25, 0.75, 0.1, 0.9] : [0.5];
      const points = places.map((part) => [r.left + r.width * part, (r.top + r.bottom) / 2]);
      const own = points.find((point) => document.elementFromPoint(...point)?.closest(everyButton) === el);
      return {
        number: i + 1,
        name: icon(el),
        point: (own ?? points[0]).map(Math.round),
        usable: !el.closest(".disabled, :disabled, [aria-disabled='true']"),
        whole: whole(el),
        reached: !!own,
      };
    });
  return {
    theme: ["hc-black", "hc-light"].find((name) => root.classList.contains(name)) ?? "other",
    look: root.classList.contains("skin"),
    page: [innerWidth, innerHeight],
    bar: box(bar),
    parts: Object.fromEntries(
      [...document.querySelectorAll(".part[id^='workbench.parts.']")]
        .filter((el) => el !== bar && seen(el))
        .map((el) => [el.id, box(el)])
        .sort(([a], [b]) => (a < b ? -1 : 1)),
    ),
    buttons: every,
    run: button(".titlebar-center .action-item:has(.codicon-play) .action-label"),
    panel: button(panelSelector),
  };
}

/**
 * Gets ready for one real click on whatever button is at this point, the way armPress does for toolbar buttons. The press is
 * noted with whether its way led through that button, and the page's own code never hears of it.
 */
export function armButton([point, everyButton]) {
  globalThis.__press?.end();
  const button = document.elementFromPoint(...point)?.closest(everyButton);
  if (!button || !button.closest(".part.titlebar") || button.closest(".disabled, :disabled, [aria-disabled='true']")) return false;
  const types = ["pointerdown", "mousedown", "pointerup", "mouseup", "click", "dblclick"];
  const events = [];
  const note = (e) => {
    events.push({ type: e.type, inside: e.composedPath().includes(button) });
    e.stopImmediatePropagation();
    // Without its pointerdown, the browser would leave out mousedown and mouseup too.
    if (!e.type.startsWith("pointer")) e.preventDefault();
  };
  for (const type of types) addEventListener(type, note, true);
  globalThis.__press = {
    events,
    end() {
      for (const type of types) removeEventListener(type, note, true);
    },
  };
  return true;
}
