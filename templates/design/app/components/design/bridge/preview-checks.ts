// Adopted sheets stay out of the HTML captured by save, export and undo.
function selector(element: Element) {
  const path = [];
  for (
    let node: Element | null = element;
    node && node !== document.body;
    node = node.parentElement
  ) {
    let index = 1;
    for (
      let prev = node.previousElementSibling;
      prev;
      prev = prev.previousElementSibling
    )
      index++;
    path.unshift(":nth-child(" + index + ")");
  }
  return "body > " + path.join(" > ");
}

export function previewChecks(stress: boolean, targets: boolean) {
  const sheet = new CSSStyleSheet();
  if (stress) {
    for (const element of document.body.querySelectorAll<HTMLElement>(
      "button,a,label,span,p,h1,h2,h3,h4,h5,h6,li,div,[role=button]",
    )) {
      if (
        element.closest(
          "[contenteditable=true],[aria-hidden=true],[data-editor-chrome]",
        ) ||
        !element.offsetWidth ||
        element.children.length
      )
        continue;
      const text = element.innerText.trim();
      if (
        text.length < 2 ||
        !/\p{L}/u.test(text) ||
        /\d+\s*[×x]\s*\d+/.test(text) ||
        !["none", "normal"].includes(
          getComputedStyle(element, "::after").content,
        )
      )
        continue;
      // Show the extra advance without inventing copy or mutating the accessible name.
      const range = document.createRange();
      range.selectNodeContents(element);
      const width = Array.from(range.getClientRects()).reduce(
        (total, rect) => total + rect.width,
        0,
      );
      if (!width) continue;
      sheet.insertRule(
        selector(element) +
          '::after { content: "" !important; display:inline-block !important; flex:none !important; vertical-align:baseline; width:' +
          width * 0.35 +
          // guard:allow-raw-color Isolated user documents have no editor palette.
          "px !important; height:.72em !important; background:repeating-linear-gradient(120deg,#a78bfa99 0 2px,#c4b5fd44 2px 4px) !important }",
      );
    }
  }
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  if (targets) {
    const boxes = Array.from(
      document.body.querySelectorAll<HTMLElement>(
        "a[href],button,input,select,textarea,summary,[role=button],[role=link],[role=checkbox],[role=switch],[tabindex]",
      ),
    )
      .filter(
        (el) =>
          el.tabIndex >= 0 &&
          !el.matches(":disabled") &&
          !el.closest("[inert],[aria-hidden=true],[data-editor-chrome]") &&
          getComputedStyle(el).visibility === "visible",
      )
      .map((el) => ({ el, box: el.getBoundingClientRect() }))
      .filter(({ box }) => box.width && box.height);
    for (const { el, box } of boxes) {
      const overlap = boxes.some(
        ({ el: other, box: b }) =>
          !el.contains(other) &&
          !other.contains(el) &&
          box.left < b.right &&
          box.right > b.left &&
          box.top < b.bottom &&
          box.bottom > b.top,
      );
      if (!overlap && box.width >= 44 && box.height >= 44) continue;
      // guard:allow-raw-color Diagnostic colors must stay distinct from user page styles.
      const color = overlap ? "#e11d48" : "#d97706";
      sheet.insertRule(
        selector(el) +
          "{outline: 2px solid " +
          color +
          " !important; outline-offset:1px !important; box-shadow: inset 0 0 0 100vmax " +
          color +
          "22 !important}",
      );
    }
  }
  const restore = () => {
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter(
      (item) => item !== sheet,
    );
    window.removeEventListener("keydown", escape, true);
  };
  function escape(e: KeyboardEvent) {
    if (e.key === "Escape") {
      restore();
      window.parent.postMessage(
        { type: "agent-native:preview-checks-ended" },
        "*",
      );
    }
  }
  window.addEventListener("keydown", escape, true);
  return restore;
}
