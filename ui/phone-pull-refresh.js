import { store } from "./store.js";

// Pull down on the session list at its top to refresh, as the native app's
// `.refreshable` does. The page scrolls natively; this only watches the drag.
const THRESHOLD = 70;

// The hint itself is rendered by Sidebar.vue from store.pullHint.
export function installPullRefresh(list, refresh, isRefreshing) {
  let start = null, ready = false;
  const reset = () => {
    start = null;
    ready = false;
    if (store.pullHint.height) store.pullHint = { height: 0, text: store.pullHint.text };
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
    store.pullHint = { height: Math.min(pull, THRESHOLD), text: ready ? "Release to refresh" : "Pull to refresh" };
  }, { passive: true });
  list.addEventListener("touchend", () => {
    const shouldRefresh = ready && !isRefreshing();
    reset();
    if (shouldRefresh) refresh();
  });
  list.addEventListener("touchcancel", reset);
}
