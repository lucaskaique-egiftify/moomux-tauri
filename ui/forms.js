import { installWhitespaceFilter, showPhoneDiff } from "./iphone-diff.js";
import { installDiffFind } from "./iphone-diff-find.js";
import { installPhoneDiffNavigation, reviewTop } from "./iphone-diff-navigation.js";
import { revisionText } from "./iphone-markdown.js";
import { installPromptSnippets } from "./snippets.js";
import { installTerminalActions } from "./iphone-terminal-actions.js";
import { store } from "./store.js";
import "./prompt-attach.css";
import "./iphone-create.css";
import "./mac-create.css";

const $ = id => document.getElementById(id);

// The create and manage sheets are Vue components (components/CreateSheet.vue, ManageSheet.vue).
// They read these options, and publish openCreate/openManage/askAction, through store.forms.
export function installForms({ call, host, selection, canCreate, hideSurface, notice, inspectFiles, sessionCreated, phoneGit,
  organization, sessionEdit, desktop, macDesktop, reviewTarget, reviewLive, phoneTag, onManageRefresh,
  sessionById = reviewTarget, onDeleted }) {
  const f = store.forms;
  function show(dialog) {
    hideSurface(true);
    dialog.showModal();
  }
  Object.assign(f, { call, host, selection, canCreate, hideSurface, notice, inspectFiles, sessionCreated, phoneGit,
    organization, sessionEdit, desktop, macDesktop, reviewTarget, reviewLive, phoneTag, sessionById, onDeleted, show,
    showChanges, phoneCreate: !!document.querySelector(".phone-list") });
  if (f.phoneCreate || desktop) installPromptSnippets($("create-form"), () => f.createAgent());
  if (phoneGit) installTerminalActions($("manage-sheet"));
  onManageRefresh(() => f.refreshManage());
  for (const dialog of [$("diff-sheet"), $("file-sheet")]) {
    dialog.querySelector("[data-close]").onclick = () => dialog.close();
    dialog.addEventListener("close", () => {
      if (!document.querySelector("dialog[open]")) hideSurface(false);
    });
  }
  let restoreChangesFocus;
  if (phoneGit) {
    const dialog = $("diff-sheet");
    // WKWebView can restore DOM focus from the queued close event, but
    // reopening the software keyboard needs the user's dismissal gesture.
    const dismiss = () => {
      dialog.close();
      if (!document.querySelector("dialog[open]")) hideSurface(false);
      restoreChangesFocus?.();
      restoreChangesFocus = null;
    };
    dialog.querySelector("[data-close]").onclick = dismiss;
    dialog.oncancel = event => {
      event.preventDefault();
      dismiss();
    };
  }
  $("new").onclick = () => f.openCreate();
  $("manage").onclick = () => f.openManage();
  let fileRequest = 0;
  async function openFile(id, path, title, back, reply) {
    const request = ++fileRequest;
    $("file-back").textContent = back;
    $("file-title").textContent = title;
    $("file-status").textContent = "Loading…";
    $("file-content").textContent = "";
    show($("file-sheet"));
    try {
      const result = reply ?? await call("ReadFile", { id, path });
      if (request !== fileRequest || !$("file-sheet").open) return;
      if (!result.path) throw Error("No file path in the reply.");
      const bytes = Uint8Array.from(atob(result.data ?? ""), char => char.charCodeAt(0));
      $("file-content").textContent = new TextDecoder().decode(bytes);
      $("file-status").textContent = bytes.length ? "" : "Empty file";
    } catch (e) {
      if (request === fileRequest && $("file-sheet").open) $("file-status").textContent = String(e);
    }
  }
  // Each installation belongs to one connected host; a switch/relaunch starts
  // a new webview document. Session IDs are only unique within that host.
  function renderChanges(session, result) {
    $("diff-summary").textContent = !result.ok ? "No Git worktree" : `Against ${result.base || "HEAD"}${result.truncated ? " · truncated" : ""}`;
    $("patch").textContent = result.patch || "No changes";
    $("patch").hidden = false;
    const files = $("changed-files");
    files.replaceChildren();
    if ((inspectFiles || desktop) && result.ok) {
      const root = session.worktree_path?.startsWith("/") ? session.worktree_path.replace(/\/+$/, "") : null;
      return showPhoneDiff(files, $("patch"), $("diff-summary"), result,
        root !== null ? path => openFile(session.id, `${root}/${path}`, path, "‹ Changes") : null,
        root !== null ? async path => {
          const fullPath = `${root}/${path}`;
          const reply = await call("ReadFile", { id: session.id, path: fullPath });
          if (reply.path !== fullPath) throw Error("File unavailable");
          return revisionText(reply);
        } : null, async (path, commit) => {
          const reply = await call("ReadBaseFile", { id: session.id, path, commit });
          if (reply.ok !== true) return null;
          if (reply.commit !== commit) throw Error("Core did not confirm the requested commit");
          return revisionText(reply);
        }, inspectFiles);
    } else if (inspectFiles || desktop) $("patch").hidden = true;
  }
  async function showChanges(session, current = () => true, restoreFocus) {
    const result = await call("Diff", { id: session.id });
    if (!current()) return;
    const dialog = $("diff-sheet");
    let updateFilters;
    const navigate = inspectFiles ? installPhoneDiffNavigation(dialog, session.name, () => updateFilters?.()) : null;
    const render = response => {
      const groups = renderChanges(session, response);
      navigate?.(groups);
    };
    render(result);
    updateFilters = inspectFiles || desktop ? installWhitespaceFilter(dialog, installDiffFind(dialog)) : null;
    const refresh = $("diff-refresh");
    refresh.hidden = !updateFilters;
    refresh.disabled = false;
    refresh.onclick = async function reload() {
      refresh.disabled = true;
      try {
        const updated = await call("Diff", { id: session.id });
        if (!dialog.open || refresh.onclick !== reload) return;
        const top = reviewTop(dialog);
        const attribute = dialog.dataset.diffRoute === "list" ? "data-list-path" : "data-review-path";
        const anchor = Array.from(dialog.querySelectorAll(`[${attribute}]`))
          .find(row => row.getBoundingClientRect().bottom > top);
        const offset = anchor?.getBoundingClientRect().top;
        const scroll = dialog.scrollTop;
        render(updated);
        updateFilters?.();
        if (anchor) {
          const same = dialog.querySelector(`[${attribute}="${CSS.escape(anchor.getAttribute(attribute))}"]`);
          if (same?.getClientRects().length) dialog.scrollTop += same.getBoundingClientRect().top - offset;
        } else dialog.scrollTop = scroll;
      } catch (error) {
        if (dialog.open && refresh.onclick === reload) notice(`Could not refresh changes: ${error}`);
      } finally {
        if (refresh.onclick === reload) refresh.disabled = false;
      }
    };
    restoreChangesFocus = restoreFocus;
    show(dialog);
  }
  return { showChanges, askDelete: session => f.askAction("DeleteSession", session),
    openTerminalFile: (id, path, reply) => openFile(id, path, path, "‹ Terminal", reply) };
}
