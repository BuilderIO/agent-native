// SPDX-License-Identifier: AGPL-3.0-only
(() => {
  const routes = new Map([
    ["Digit1", "/photos"],
    ["Digit2", "/albums"],
    ["Digit3", "/favorites"],
  ]);
  window.addEventListener("keydown", (event) => {
    const route = routes.get(event.code);
    if (
      !route ||
      !event.altKey ||
      !event.shiftKey ||
      event.metaKey ||
      event.ctrlKey ||
      event.repeat ||
      event.defaultPrevented ||
      event.isComposing ||
      !["/photos", "/albums", "/favorites", "/archive", "/explore"].includes(
        location.pathname,
      ) ||
      document.querySelector(
        'dialog[open], [role="dialog"], [data-asset][data-selected]',
      ) ||
      event.target?.closest?.(
        'input, textarea, select, [contenteditable], [role="textbox"]',
      )
    )
      return;
    const link = document.querySelector('#sidebar a[href="' + route + '"]');
    if (!link || link.closest("[inert]") || link.origin !== location.origin)
      return;
    event.preventDefault();
    link.click();
  });
})();
