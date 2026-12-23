/**
 * Clicks as a user does. jsdom marks every dispatched event as a script's, so
 * this marks the one it is dispatching, which a page's script cannot do.
 */
export function clickAsUser(target: EventTarget): MouseEvent {
  const click = new MouseEvent("click", { bubbles: true, cancelable: true });
  const trust = () => {
    const dispatching: unknown = Reflect.get(window, "_currentEvent");
    if (typeof dispatching === "object" && dispatching !== null) {
      Reflect.set(dispatching, "isTrusted", true);
    }
  };
  window.addEventListener("click", trust, { capture: true, once: true });
  target.dispatchEvent(click);
  if (!click.isTrusted) {
    throw new Error("This DOM could not mark a click as the user's.");
  }
  return click;
}
