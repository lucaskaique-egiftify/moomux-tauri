import "@afitzgerald/hunkwork-web/patch.css";
import "./iphone-diff.css";
import "@afitzgerald/hunkwork-web/comparison.css";
import "./iphone-reader-parity.css";
import { store } from "./store.js";
import { installWhitespaceFilter, showPhoneDiff } from "./iphone-diff.js";
import { installDiffFind } from "./iphone-diff-find.js";
import { readBaseText, readWorktreeText } from "./iphone-markdown.js";
import { normalizeHost } from "./host.js";
import { installPhoneChanges } from "./phone-changes.js";
import { installPromptSnippets } from "./snippets.js";
import "./prompt-attach.css";
import "./iphone-create.css";
import "./mac-create.css";

const $ = id => document.getElementById(id);

// The create and manage sheets are Vue components (components/CreateSheet.vue, ManageSheet.vue).
// They read these options, and publish openCreate/openManage/askAction, through store.forms.
// The Changes sheet's rows (DiffSheet.vue holds its markup) and the phone's Changes screen
// (phone-changes.js) are built by hand on top of Hunkwork.
export function installForms({ call, host, selection, canCreate, hideSurface, notice, alert, inspectFiles, prepareSessionCreated, phoneGit,
  organization, sessionEdit, desktop, macDesktop, reviewTarget, reviewLive, phoneTag, onManageRefresh,
  sessionById = reviewTarget, onDeleting, onDeleted }) {
  const f = store.forms;
  function show(dialog) {
    hideSurface(true);
    dialog.showModal();
  }
  Object.assign(f, { call, host, selection, canCreate, hideSurface, notice, alert, inspectFiles, prepareSessionCreated, phoneGit,
    organization, sessionEdit, desktop, macDesktop, reviewTarget, reviewLive, phoneTag, sessionById, onDeleting, onDeleted, show,
    showChanges, phoneCreate: !!document.querySelector(".phone-list") });
  if (f.phoneCreate || desktop) installPromptSnippets($("create-form"), () => f.createAgent());
  onManageRefresh(() => f.refreshManage());
  for (const dialog of [$("diff-sheet"), $("file-sheet")]) {
    dialog.querySelector("[data-close]").onclick = () => dialog.close();
    dialog.addEventListener("close", () => {
      if (!document.querySelector("dialog[open]")) hideSurface(false);
    });
  }
  $("new").onclick = () => f.openCreate();
  $("manage").onclick = () => f.openManage();
  let fileRequest = 0;
  const showFile = (back, title, status, content = "") => {
    store.file = { back, title, status, content };
    return ++fileRequest;
  };
  function openFileSheet(request) {
    show($("file-sheet"));
    $("file-reader-body").scrollTo(0, 0);
    return request;
  }
  async function openFile(id, path, title, back, reply, current = () => true) {
    const request = openFileSheet(showFile(back, title, "Loading…"));
    try {
      const result = reply ?? await call("ReadFile", { id, path });
      if (request !== fileRequest || !$("file-sheet").open || !current()) return;
      if (!result.path) throw Error("No file path in the reply.");
      const bytes = Uint8Array.from(atob(result.data ?? ""), char => char.charCodeAt(0));
      showFile(back, title, bytes.length ? "" : "Empty file", new TextDecoder().decode(bytes));
    } catch (e) {
      if (request === fileRequest && $("file-sheet").open && current()) showFile(back, title, String(e));
    }
  }
  const phoneChanges = phoneGit ? installPhoneChanges($, {
    call, computer: normalizeHost(host) || host, openFile, show, hideSurface, connection: phoneGit.connection,
    opened: phoneGit.changesOpened, closed: phoneGit.changesClosed,
  }) : null;
  // Each installation belongs to one connected host; a switch/relaunch starts
  // a new webview document. Session IDs are only unique within that host.
  function renderChanges(session, result) {
    $("diff-summary").textContent = !result.ok ? "No Git worktree" : `Against ${result.base || "HEAD"}${result.truncated ? " · truncated" : ""}`;
    $("patch").textContent = result.patch || "No changes";
    $("patch").hidden = false;
    const files = $("changed-files");
    files.replaceChildren();
    if (desktop && result.ok) {
      const root = session.worktree_path?.startsWith("/") ? session.worktree_path.replace(/\/+$/, "") : null;
      return showPhoneDiff(files, $("patch"), $("diff-summary"), result,
        root !== null ? path => openFile(session.id, `${root}/${path}`, path, "Back to diff") : null,
        root !== null ? path => readWorktreeText(call, session.id, `${root}/${path}`) : null,
        (path, commit) => readBaseText(call, session.id, path, commit));
    } else if (desktop) $("patch").hidden = true;
  }
  async function showChanges(session) {
    const result = await call("Diff", { id: session.id });
    const dialog = $("diff-sheet");
    renderChanges(session, result);
    const updateFilters = desktop ? installWhitespaceFilter(dialog, installDiffFind(dialog)) : null;
    const refresh = $("diff-refresh");
    refresh.hidden = !updateFilters;
    refresh.disabled = false;
    refresh.onclick = async function reload() {
      refresh.disabled = true;
      try {
        const updated = await call("Diff", { id: session.id });
        if (!dialog.open || refresh.onclick !== reload) return;
        const top = dialog.getBoundingClientRect().top;
        const anchor = [...dialog.querySelectorAll("[data-review-path]")]
          .find(row => row.getBoundingClientRect().bottom > top);
        const offset = anchor?.getBoundingClientRect().top;
        const scroll = dialog.scrollTop;
        renderChanges(session, updated);
        updateFilters?.();
        const same = anchor && dialog.querySelector(`[data-review-path="${CSS.escape(anchor.dataset.reviewPath)}"]`);
        if (same?.getClientRects().length) dialog.scrollTop += same.getBoundingClientRect().top - offset;
        else dialog.scrollTop = scroll;
      } catch (error) {
        if (dialog.open && refresh.onclick === reload) alert(`Could not refresh changes: ${error}`);
      } finally {
        if (refresh.onclick === reload) refresh.disabled = false;
      }
    };
    show(dialog);
  }
  return { phoneChanges, openFile, askDelete: session => f.askAction("DeleteSession", session),
    askKill: session => f.askAction("KillTmux", session),
    openTerminalFile: (id, path, reply) => openFile(id, path, path, "Back to terminal", reply),
    showTerminalFile: (name, content) => {
      showFile("Back to terminal", name, content === "" ? "Empty file" : "", content);
      openFileSheet();
    } };
}
