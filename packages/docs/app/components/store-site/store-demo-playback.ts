/** Share of a demo that must be inside the viewport for it to run. */
export const MIN_VISIBLE = 0.25;

/** Tells a demo whether it is on screen. Every demo in view runs at once. */
export function watchInView(el: Element, setInView: (inView: boolean) => void) {
  if (typeof IntersectionObserver === "undefined") {
    setInView(true);
    return () => {};
  }
  const observer = new IntersectionObserver(
    (entries) =>
      setInView((entries.at(-1)?.intersectionRatio ?? 0) >= MIN_VISIBLE),
    { threshold: [0, MIN_VISIBLE] },
  );
  observer.observe(el);
  return () => observer.disconnect();
}
