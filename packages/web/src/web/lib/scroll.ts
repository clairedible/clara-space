/**
 * Scroll to an element that may not be mounted yet — the click can navigate
 * first, so retry for a few frames before giving up.
 */
export function scrollToAnchor(id: string) {
  let tries = 0;
  const tick = () => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    if (tries++ < 45) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/**
 * Fired just before a group is scrolled to, so the page can drop any filter
 * that would keep the target card off screen.
 */
export const FOCUS_GROUP_EVENT = "claras-space:focus-group";

/** Open a group card: clear the page's filters, then scroll to it. */
export function focusGroup(anchor: string) {
  window.dispatchEvent(new Event(FOCUS_GROUP_EVENT));
  scrollToAnchor(anchor);
}

/** Run `handler` whenever a group is being focused. */
export function onFocusGroup(handler: () => void) {
  window.addEventListener(FOCUS_GROUP_EVENT, handler);
  return () => window.removeEventListener(FOCUS_GROUP_EVENT, handler);
}
