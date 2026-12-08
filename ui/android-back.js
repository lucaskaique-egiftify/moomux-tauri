// MainActivity asks this before it lets Back reach the WebView history. An open
// menu closes first, the way Escape closes it. Otherwise Back closes the top
// open sheet the way a dismissal does: a cancelable "cancel" event first, so a
// sheet that refuses to close mid-save stays open (a confirmation cancels the
// same way). Returns false when nothing is open, or when the top sheet is the
// Changes sheet, whose Back is unwound by the history entry it pushes (see
// popstate in app.js).
export function installAndroidBack() {
  window.moomuxAndroidBack = () => {
    const menu = [...document.querySelectorAll(".pilot-row-menu, :popover-open")].pop();
    if (menu) {
      // The menus close on Escape and put focus back on their trigger.
      menu.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
      if (menu.matches(":popover-open")) menu.hidePopover();
      return true;
    }
    const sheet = [...document.querySelectorAll("dialog[open]:modal")].pop();
    if (!sheet || sheet.id === "diff-sheet") return false;
    const cancel = new Event("cancel", { cancelable: true });
    sheet.dispatchEvent(cancel);
    if (!cancel.defaultPrevented && sheet.open) sheet.close();
    return true;
  };
}
