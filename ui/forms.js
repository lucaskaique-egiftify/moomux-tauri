import "@afitzgerald/hunkwork-web/patch.css";
import "./iphone-diff.css";
import "@afitzgerald/hunkwork-web/comparison.css";
import "./iphone-reader-parity.css";
import { store } from "./store.js";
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
    // DiffSheet handles Cancel for the diff sheet (Back from the page first).
    if (dialog === manage) dialog.oncancel = event => {
      event.preventDefault();
      dismiss();
    };
  }
  $("new").onclick = () => f.openCreate();
  $("manage").onclick = () => f.openManage();
  let fileRequest = 0;
  const showFile = (back, title, status, content = "") => { store.file = { back, title, status, content }; };
  async function openFile(id, path, title, back, reply) {
    const request = ++fileRequest;
    showFile(back, title, "Loading…");
    show($("file-sheet"));
    try {
      const result = reply ?? await call("ReadFile", { id, path });
      if (request !== fileRequest || !$("file-sheet").open) return;
      if (!result.path) throw Error("No file path in the reply.");
      const bytes = Uint8Array.from(atob(result.data ?? ""), char => char.charCodeAt(0));
      showFile(back, title, bytes.length ? "" : "Empty file", new TextDecoder().decode(bytes));
    } catch (e) {
      if (request === fileRequest && $("file-sheet").open) showFile(back, title, String(e));
    }
  }
  // Each installation belongs to one connected host; a switch/relaunch starts
  // a new webview document. Session IDs are only unique within that host.
  // The DiffSheet component renders the reply and calls `show` once it is ready.
  async function showChanges(session, current = () => true, restoreFocus) {
    const result = await call("Diff", { id: session.id });
    if (!current()) return;
    const root = session.worktree_path?.startsWith("/") ? session.worktree_path.replace(/\/+$/, "") : null;
    await new Promise(resolve => {
      store.diff = { name: session.name, result, inspectFiles, desktop, notice,
        reload: () => call("Diff", { id: session.id }),
        openFile: root !== null ? path => openFile(session.id, `${root}/${path}`, path, "‹ Changes") : null,
        readText: root !== null ? async path => {
          const fullPath = `${root}/${path}`;
          const reply = await call("ReadFile", { id: session.id, path: fullPath });
          if (reply.path !== fullPath) throw Error("File unavailable");
          return revisionText(reply);
        } : null,
        readBase: async (path, commit) => {
          const reply = await call("ReadBaseFile", { id: session.id, path, commit });
          if (reply.ok !== true) return null;
          if (reply.commit !== commit) throw Error("Core did not confirm the requested commit");
          return revisionText(reply);
        },
        show() {
          restoreChangesFocus = restoreFocus;
          show($("diff-sheet"));
          resolve();
        } };
    });
  }
  return { showChanges, askDelete: session => f.askAction("DeleteSession", session),
    openTerminalFile: (id, path, reply) => openFile(id, path, path, "‹ Terminal", reply) };
}
