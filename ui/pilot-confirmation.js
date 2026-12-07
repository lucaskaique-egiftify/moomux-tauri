import "./pilot-confirmation.css";

// Keep the native dialog open so desktop terminal input remains blocked.
export async function confirmInDialog(container, { androidBack = false, ...options }) {
  const { confirmAction } = await import("./vendor/row-menu/menu.js");
  if (!container.open) return false;
  if (!confirmAction) throw Error("Could not open the confirmation.");
  const visible = [...container.children].filter(child => !child.hidden);
  const focused = document.activeElement;
  const back = androidBack && window.moomuxAndroidRowMenuBack;
  const backEvent = "moomux-android-row-menu-back";
  function onBack() {
    if (!container.open) return;
    // The native handler disarms itself on each press. Keep intercepting Back
    // until the dialog closes, including while a confirmed action is pending.
    back.postMessage("open");
    container.dispatchEvent(new Event("cancel", { cancelable: true }));
  }
  for (const child of visible) child.hidden = true;
  container.classList.add("pilot-confirming");
  try {
    if (back) {
      window.addEventListener(backEvent, onBack);
      back.postMessage("open");
    }
    return await confirmAction({ ...options, container, dismissOnOutside: false });
  } finally {
    if (back) {
      window.removeEventListener(backEvent, onBack);
      back.postMessage("close");
    }
    container.classList.remove("pilot-confirming");
    for (const child of visible) child.hidden = false;
    if (container.open && container.contains(focused)) focused.focus({ preventScroll: true });
  }
}
