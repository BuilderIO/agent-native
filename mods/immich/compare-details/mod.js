// SPDX-License-Identifier: AGPL-3.0-only
(() => {
  let comparison;
  const photos = new Map();

  // Let Immich load the active asset so Favorite and Escape keep their usual behavior.
  function activate(id) {
    const link = document.createElement("a");
    link.href = "/photos/" + encodeURIComponent(id) + location.search;
    link.dataset.sveltekitReplacestate = "true";
    link.dataset.sveltekitNoscroll = "true";
    document.body.append(link);
    link.click();
    link.remove();
  }

  function mount(viewer, state) {
    const split = document.createElement("div");
    split.className = "absolute inset-x-0 bottom-0 flex gap-1 bg-black";
    split.style.cssText = "top:64px;touch-action:none;z-index:2";
    const panes = state.ids.map((id, index) => {
      const pane = document.createElement("button");
      pane.type = "button";
      pane.className = "relative flex-1 overflow-hidden text-white";
      pane.setAttribute("aria-label", "Photo " + (index + 1));
      pane.title = "Scroll to zoom, drag to pan, double-click to reset";
      const image = new Image();
      image.alt = "";
      image.draggable = false;
      image.className = "absolute";
      image.style.cssText =
        "top:0;left:0;transform-origin:0 0;max-width:none;pointer-events:none";
      image.onload = draw;
      image.onerror = () => pane.append("Could not load photo");
      const asset = "/api/assets/" + encodeURIComponent(id);
      image.src = asset + "/thumbnail?size=preview&edited=true";
      let requestedOriginal = false;
      pane.append(image);
      split.append(pane);
      pane.onclick = () => {
        if (location.pathname !== "/photos/" + id) activate(id);
      };
      pane.ondblclick = () => {
        Object.assign(state, { zoom: 1, x: 0.5, y: 0.5 });
        draw();
      };
      function dimensions() {
        const fit = Math.min(
          pane.clientWidth / image.naturalWidth,
          pane.clientHeight / image.naturalHeight,
        );
        return [image.naturalWidth * fit, image.naturalHeight * fit];
      }
      pane.onwheel = (event) => {
        event.preventDefault();
        event.stopPropagation();
        if (!image.naturalWidth) return;
        const [width, height] = dimensions();
        const zoom = Math.max(
          1,
          Math.min(12, state.zoom * Math.exp(-event.deltaY * 0.003)),
        );
        const factor = 1 / state.zoom - 1 / zoom;
        state.x += ((event.offsetX - pane.clientWidth / 2) * factor) / width;
        state.y += ((event.offsetY - pane.clientHeight / 2) * factor) / height;
        state.zoom = zoom;
        draw();
      };
      pane.onpointerdown = (event) => {
        if (event.button !== 0) return;
        pane.setPointerCapture(event.pointerId);
        const { x, y } = state;
        const [width, height] = dimensions();
        pane.onpointermove = (move) => {
          if (!width || !height) return;
          state.x = x - (move.clientX - event.clientX) / (width * state.zoom);
          state.y = y - (move.clientY - event.clientY) / (height * state.zoom);
          draw();
        };
      };
      pane.onlostpointercapture = () => (pane.onpointermove = null);
      return () => {
        const active = location.pathname === "/photos/" + id;
        pane.setAttribute("aria-pressed", String(active));
        pane.style.outline = active ? "2px solid currentColor" : "";
        pane.style.outlineOffset = "-2px";
        pane.style.cursor = state.zoom > 1 ? "grab" : "zoom-in";
        if (!image.naturalWidth) return;
        const [width, height] = dimensions();
        if (
          !requestedOriginal &&
          state.zoom > 1 &&
          width * state.zoom > image.naturalWidth
        ) {
          requestedOriginal = true;
          const original = new Image();
          original.src = asset + "/original?edited=true";
          void original.decode().then(
            () => {
              if (split.isConnected) image.src = original.src;
            },
            () => {},
          );
        }
        image.style.width = width + "px";
        image.style.height = height + "px";
        image.style.transform =
          "translate(" +
          (pane.clientWidth / 2 - state.x * width * state.zoom) +
          "px," +
          (pane.clientHeight / 2 - state.y * height * state.zoom) +
          "px) scale(" +
          state.zoom +
          ")";
      };
    });
    function draw() {
      const limit = 0.5 / state.zoom;
      state.x = Math.max(limit, Math.min(1 - limit, state.x));
      state.y = Math.max(limit, Math.min(1 - limit, state.y));
      for (const render of panes) render();
    }
    viewer.append(split);
    // Immich animates the adaptive image when the toolbar zoom button is used.
    const nativeZoom = new MutationObserver((records) => {
      for (const { target } of records) {
        if (
          !target.matches('[role="presentation"] > .size-full') ||
          !target.style.transform
        )
          continue;
        const scale = new DOMMatrix(target.style.transform).a;
        if (scale >= 1 && scale !== state.nativeScale) {
          state.nativeScale = scale;
          state.zoom = scale;
          draw();
        }
      }
    });
    const content = viewer.querySelector('[data-testid="viewer-content"]');
    if (content)
      nativeZoom.observe(content, {
        subtree: true,
        attributes: true,
        attributeFilter: ["style"],
      });
    const resize = new ResizeObserver(draw);
    resize.observe(split);
    draw();
    return {
      split,
      draw,
      dispose() {
        nativeZoom.disconnect();
        resize.disconnect();
        split.remove();
      },
    };
  }

  function update() {
    const viewer = document.getElementById("immich-asset-viewer");
    if (comparison) {
      if (comparison.ids.some((id) => location.pathname === "/photos/" + id)) {
        if (!viewer) return;
        if (!comparison.view?.split.isConnected) {
          comparison.view?.dispose();
          comparison.view = mount(viewer, comparison);
        }
        return;
      }
      if (!comparison.view && location.pathname === "/photos") return;
      comparison.view?.dispose();
      comparison = undefined;
    }
    if (viewer || location.pathname !== "/photos") return;
    const bar = document.querySelector('[data-testid="control-bar"]');
    const count = Number(bar?.querySelector("p.block")?.textContent);
    if (!count || count > 2) photos.clear();
    else {
      // The virtual timeline unmounts selected tiles as the user scrolls.
      const tiles = document.querySelectorAll(
        "#asset-grid [data-asset][data-selected]",
      );
      if (tiles.length === count) photos.clear();
      for (const tile of tiles) {
        photos.set(tile.dataset.asset, !tile.querySelector(".tabular-nums"));
      }
    }
    const trigger = bar?.querySelector('button[id^="context-menu-button-"]');
    if (!trigger) return;
    const menu = document.getElementById(trigger.getAttribute("aria-controls"));
    const sample = menu?.querySelector(
      '[role="menuitem"]:not(#compare-details)',
    );
    if (!sample) return;
    const item = menu.querySelector("#compare-details");
    if (
      count !== 2 ||
      photos.size !== 2 ||
      [...photos.values()].includes(false)
    ) {
      item?.remove();
      return;
    }
    if (item) {
      item.classList.toggle(
        "bg-slate-300",
        menu.getAttribute("aria-activedescendant") === item.id,
      );
      return;
    }
    const option = document.createElement("li");
    option.id = "compare-details";
    option.role = "menuitem";
    option.className = sample.className + " hover:bg-slate-300";
    option.textContent = "Compare details";
    option.onclick = () => {
      const ids = [...photos.keys()];
      trigger.click();
      comparison = { ids, nativeScale: 1, zoom: 1, x: 0.5, y: 0.5 };
      activate(ids[0]);
    };
    menu.prepend(option);
  }

  window.navigation?.addEventListener("currententrychange", () => {
    comparison?.view?.draw();
    update();
  });
  new MutationObserver(update).observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: [
      "aria-expanded",
      "aria-activedescendant",
      "data-selected",
    ],
  });
  update();
})();
