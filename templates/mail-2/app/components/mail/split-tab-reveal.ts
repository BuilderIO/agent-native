export function revealSplitTab(strip: HTMLElement, tab: HTMLElement) {
  const stripBox = strip.getBoundingClientRect();
  const tabBox = tab.getBoundingClientRect();
  if (stripBox.width === 0 || tabBox.width === 0) return;
  const insetElement = strip.querySelector<HTMLElement>(
    "[data-split-reveal-inset]",
  );
  const rightInset =
    insetElement && !tab.contains(insetElement)
      ? insetElement.getBoundingClientRect().width
      : 0;
  if (tabBox.left < stripBox.left) {
    strip.scrollLeft -= stripBox.left - tabBox.left;
  } else if (tabBox.right > stripBox.right - rightInset) {
    strip.scrollLeft += tabBox.right - (stripBox.right - rightInset);
  }
}
