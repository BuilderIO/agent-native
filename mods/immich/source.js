// SPDX-License-Identifier: AGPL-3.0-only
// Included only while a desktop mod changes the upstream page.
(() => {
  function offer() {
    const sidebar = document.querySelector("#sidebar > div");
    if (!sidebar || sidebar.querySelector("[data-immich-source]")) return;
    const details = document.createElement("details");
    details.dataset.immichSource = "";
    details.className = "ms-4 mb-6 text-sm";
    const summary = document.createElement("summary");
    summary.className = "cursor-pointer text-primary";
    summary.textContent = "Immich source (AGPLv3)";
    details.append(summary);
    const notice = document.createElement("p");
    notice.className = "break-all select-text";
    notice.textContent =
      "Immich v3.4.3 with Agent-Native changes dated 2026-12-17. " +
      "Get the original source at https://github.com/immich-app/immich/archive/3cda48cf1587ab1d7bece6a52418bc78b4f98789.tar.gz";
    details.append(notice);
    for (const element of document.head.querySelectorAll(
      'link[href^="/__local-web/"], script[src^="/__local-web/"]',
    )) {
      const path = element.getAttribute("href") || element.getAttribute("src");
      if (!/^\/__local-web\/[a-z0-9-]+\.(css|js)$/.test(path)) continue;
      const item = document.createElement("details");
      const label = document.createElement("summary");
      label.textContent = path.split("/").pop();
      label.className = "cursor-pointer";
      const source = document.createElement("pre");
      source.className = "max-h-64 overflow-auto select-text";
      item.addEventListener("toggle", async () => {
        if (!item.open || source.textContent) return;
        const response = await fetch(path, { redirect: "error" });
        if (response.ok) source.textContent = await response.text();
      });
      item.append(label, source);
      details.append(item);
    }
    sidebar.append(details);
  }
  offer();
  new MutationObserver(offer).observe(document.body, {
    childList: true,
    subtree: true,
  });
})();
