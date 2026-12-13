export const NAVIGATION_PROGRESS_EVENT = "ani-vfx:navigation-start";

export function startNavigationProgress() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(NAVIGATION_PROGRESS_EVENT));
}
