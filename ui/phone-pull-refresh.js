// Pull down on the session list at its top to refresh, as the native app's
// `.refreshable` does. The page scrolls natively; this only watches the drag.
const THRESHOLD = 70;

export function installPullRefresh(list, refresh, isRefreshing) {
  const hint = document.createElement("div");
  hint.id = "phone-pull-refresh";
  hint.setAttribute("aria-hidden", "true");
  hint.style.cssText = "height:0;overflow:hidden;text-align:center;font-size:.85em;opacity:.7";
  list.before(hint);
  let start = null, ready = false;
  const reset = () => {
    start = null;
    ready = false;
    hint.style.height = "0";
  };
  list.addEventListener("touchstart", event => {
    reset();
    if (!isRefreshing() && list.scrollTop <= 0 && event.touches.length === 1) start = event.touches[0];
  }, { passive: true });
  list.addEventListener("touchmove", event => {
    if (!start) return;
    if (event.touches.length !== 1) return reset();
    const { clientX, clientY } = event.touches[0];
    const pull = clientY - start.clientY;
    if (pull <= 0 || Math.abs(clientX - start.clientX) > pull || list.scrollTop > 0) return reset();
    ready = pull >= THRESHOLD;
    hint.textContent = ready ? "Release to refresh" : "Pull to refresh";
    hint.style.height = `${Math.min(pull, THRESHOLD)}px`;
    hint.style.lineHeight = hint.style.height;
  }, { passive: true });
  list.addEventListener("touchend", () => {
    const shouldRefresh = ready && !isRefreshing();
    reset();
    if (shouldRefresh) refresh();
  });
  list.addEventListener("touchcancel", reset);
}
