// SPDX-License-Identifier: AGPL-3.0-only
(() => {
  function sharpness(image, context) {
    const size = context.canvas.width;
    context.clearRect(0, 0, size, size);
    context.drawImage(image, 0, 0, size, size);
    const pixels = context.getImageData(0, 0, size, size).data;
    const gray = new Float32Array(size * size);
    for (let i = 0; i < gray.length; i++) {
      gray[i] =
        0.299 * pixels[i * 4] +
        0.587 * pixels[i * 4 + 1] +
        0.114 * pixels[i * 4 + 2];
    }
    let sum = 0;
    let squares = 0;
    for (let y = 1; y < size - 1; y++) {
      for (let x = 1; x < size - 1; x++) {
        const i = y * size + x;
        const edge =
          gray[i - 1] +
          gray[i + 1] +
          gray[i - size] +
          gray[i + size] -
          4 * gray[i];
        sum += edge;
        squares += edge * edge;
      }
    }
    const count = (size - 2) ** 2;
    return squares / count - (sum / count) ** 2;
  }

  function attach(row) {
    const toolbar = row.parentElement.previousElementSibling;
    const sample = toolbar?.querySelector("button");
    if (!sample || toolbar.querySelector("[data-sharpness]")) return;
    row.dataset.sharpnessGroup = "";
    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.dataset.sharpness = "";
    trigger.className = sample.className;
    trigger.style.borderRadius = "999px";
    trigger.classList.add("px-4");
    trigger.setAttribute("aria-label", "Group options");
    trigger.textContent = "•••";
    const menu = document.createElement("div");
    menu.popover = "auto";
    menu.className = "rounded-lg bg-slate-100 shadow-lg";
    menu.style.margin = "0";
    trigger.popoverTargetElement = menu;
    menu.addEventListener("beforetoggle", () => {
      const rect = trigger.getBoundingClientRect();
      menu.style.top = rect.bottom + 4 + "px";
      menu.style.left = Math.max(0, rect.right - 190) + "px";
    });
    const action = document.createElement("button");
    action.type = "button";
    action.className =
      "w-full p-4 text-start text-sm font-medium text-immich-fg hover:bg-slate-300";
    action.textContent = "Rank sharpness";
    menu.append(action);
    toolbar.append(trigger, menu);

    let ranked = false;
    action.onclick = async () => {
      menu.hidePopover();
      if (ranked) {
        for (const card of row.children) {
          card.style.removeProperty("order");
          card.querySelector("[data-rank]")?.remove();
        }
        ranked = false;
        trigger.textContent = "•••";
        action.textContent = "Rank sharpness";
        return;
      }
      const cards = [...row.children];
      const images = cards.map((card) =>
        card.querySelector("button[aria-pressed] > img"),
      );
      trigger.disabled = true;
      trigger.textContent = "Ranking…";
      try {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 320;
        const context = canvas.getContext("2d", { willReadFrequently: true });
        const scores = [];
        for (const [index, image] of images.entries()) {
          if (!row.isConnected) return;
          // A photo that will not load ranks last instead of cancelling the whole group.
          const score = await image
            .decode()
            .then(() => sharpness(image, context))
            .catch(() => -Infinity);
          scores.push({ index, score });
        }
        if (!row.isConnected || images.some((image) => !row.contains(image)))
          return;
        scores
          .sort((a, b) => b.score - a.score)
          .forEach(({ index, score }, rank) => {
            const badge = document.createElement("span");
            badge.dataset.rank = "";
            badge.className =
              "absolute inset-s-2 top-1/2 rounded-xl bg-black/40 px-3 py-1 text-sm font-medium text-white";
            badge.textContent =
              rank === 0 && Number.isFinite(score)
                ? "1 · Sharpest"
                : String(rank + 1);
            images[index].parentElement.append(badge);
            cards[index].style.order = rank;
          });
        row.parentElement.scrollLeft = 0;
        ranked = true;
        trigger.textContent = "Sharpness ▾";
        action.textContent = "Restore original order";
      } catch {
        trigger.textContent = "Could not rank photos ▾";
      } finally {
        trigger.disabled = false;
      }
    };
  }

  function update() {
    if (location.pathname !== "/utilities/duplicates") return;
    const row = document.querySelector(
      ".overflow-x-auto > .flex-nowrap:has(button[aria-pressed] > img)",
    );
    if (row?.children.length >= 2) attach(row);
  }
  update();
  new MutationObserver(update).observe(document.body, {
    childList: true,
    subtree: true,
  });
})();
