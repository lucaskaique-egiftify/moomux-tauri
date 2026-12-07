import "./mac-batch.css";
import { confirmInDialog } from "./pilot-confirmation.js";

const cleanWorktree = "No changed files or unpushed commits";
const unchecked = "couldn't check";
const actions = {
  Pin: ["SetSessionPinned", "pinned", "Unpin"],
  Archive: ["SetSessionArchived", "archived", "Unarchive"],
  Protect: ["SetSessionProtected", "protected", "Unprotect"],
  File: ["SetSessionFolder"], Park: ["KillTmux"], Delete: ["DeleteSession"],
};
const identity = s => JSON.stringify([s.id, s.project, s.created_at, s.worktree_path, s.tmux_session]);
const live = state => ["working", "background", "needs-input", "done"].includes(state);

export function installSessionBatch({ list, state, call, notice, hidePane, modeChanged, phone }) {
  const toggle = document.createElement("button");
  toggle.textContent = "Select";
  toggle.setAttribute("aria-label", "Select sessions");
  const done = document.createElement("button");
  if (phone) {
    toggle.classList.add("phone-select-sessions");
    phone.options.querySelector("#archived").closest("label").after(toggle);
    done.textContent = "Done";
    phone.trailing.append(done);
  } else {
    document.getElementById("mac-workspace-menu")?.prepend(toggle);
  }
  const bar = document.createElement("section");
  bar.className = "mac-batch";
  bar.setAttribute("aria-label", "Selected session actions");
  bar.innerHTML = `<strong role="status"></strong><button type="button">Select merged or closed</button>
    <div class="mac-batch-actions"></div>`;
  list.before(bar);
  const [count, finished, buttons] = bar.children;
  if (phone) {
    phone.filters.after(bar);
    bar.className = "phone-selection-bar";
    buttons.removeAttribute("class");
    finished.textContent = "Merged or Closed";
    count.className = "selection-count";
  }
  const dialog = document.createElement("dialog");
  dialog.className = "mac-batch-confirm mac-compact-dialog";
  dialog.dataset.action = "File";
  dialog.setAttribute("aria-labelledby", "mac-batch-title");
  dialog.innerHTML = `<h2 id="mac-batch-title"></h2><p>Choose a destination.</p><ul></ul>
    <label>Folder <select></select></label><p role="alert"></p>
    <div class="buttons"><button autofocus>Cancel</button><button>File</button></div>`;
  const deleteShell = document.createElement("dialog");
  deleteShell.className = "batch-delete-shell";
  document.body.append(dialog, deleteShell);
  const [title, , fileList, folderLabel, error] = dialog.children;
  const folder = folderLabel.firstElementChild;
  const [cancel, confirm] = dialog.querySelectorAll("button");

  const marked = new Map();
  let active = false, busy = false, review, anchor;
  const reviewing = () => dialog.open || deleteShell.open;
  function available() {
    const { online, snapshot } = state();
    return new Map((online ? snapshot.sessions || [] : []).map(s => [s.id, s]));
  }
  function targets() {
    const current = available();
    return [...marked.keys()].map(id => current.get(id)).filter(Boolean);
  }
  function mark(s) { marked.set(s.id, identity(s)); }
  function finishedSessions(sessions) {
    const {views} = state().snapshot;
    return [...sessions.values()].filter(s => !s.protected &&
      ["merged", "closed"].includes(views?.[s.id]?.pr?.state?.toLowerCase()));
  }
  function check(plan, target) {
    const s = available().get(target.id);
    if (!s || !marked.has(s.id) || identity(s) !== identity(target))
      throw Error(`${target.name} is no longer available. Review the selection.`);
    if (plan.kind === "Delete" && s.protected) throw Error(`${s.name} is protected from deletion.`);
    if (plan.kind === "Park" && !live(state().snapshot.views?.[s.id]?.state))
      throw Error(`${s.name} is no longer live.`);
    return s;
  }
  function refresh() {
    toggle.disabled = busy || (!active && (!state().online || !list.querySelector(".row")));
    toggle.textContent = phone || !active ? "Select Sessions" : "Done";
    toggle.setAttribute("aria-label", phone ? "Select Sessions" : active ? "Finish selecting sessions" : "Select sessions");
    if (!phone) toggle.title = toggle.getAttribute("aria-label");
    toggle.setAttribute("aria-pressed", String(active));
    bar.hidden = !active;
    if (phone) {
      toggle.hidden = active;
      done.hidden = !active;
      done.disabled = busy;
      list.closest("aside").classList.toggle("selecting-sessions", active);
    }
    if (!active) return;
    const availableNow = available();
    for (const [id, key] of marked) {
      if (!availableNow.has(id) || identity(availableNow.get(id)) !== key) marked.delete(id);
    }
    const selection = targets();
    const protectedCount = selection.filter(s => s.protected).length;
    count.textContent = `${selection.length} selected${protectedCount ? ` · ${protectedCount} protected` : ""}`;
    for (const row of list.querySelectorAll(".row[data-session-id]")) {
      row.setAttribute("aria-pressed", String(marked.has(row.dataset.sessionId)));
    }
    for (const button of buttons.children) {
      const kind = button.dataset.action;
      const [, flag, offLabel] = actions[kind];
      button.textContent = flag && selection.length && selection.every(s => s[flag]) ? offLabel : kind;
      const protectedNames = kind === "Delete" ? selection.filter(s => s.protected).map(s => s.name) : [];
      button.title = protectedNames.length ? `Protected, will be skipped: ${protectedNames.join(", ")}` : "";
      button.disabled = busy || !selection.length || (kind === "Delete" && protectedNames.length === selection.length) ||
        (kind === "Park" && !selection.some(s => live(state().snapshot.views?.[s.id]?.state)));
      if (phone) {
        const eligible = selection.length - protectedCount;
        button.textContent = `Delete (${eligible})`;
        button.disabled = busy || !eligible;
      }
    }
    finished.disabled = busy || !finishedSessions(availableNow).length;
    finished.title = "Select unprotected sessions with merged or closed pull requests, including archived sessions.";
    if (review && !busy && reviewing()) {
      try { review.sessions.forEach(s => check(review, s)); }
      catch (e) { invalidate(review, e.message); }
    }
  }

  function invalidate(plan, message) {
    plan.invalid = message;
    if (plan.kind === "Delete") plan.update?.({error: message, disabled: true});
    else { error.textContent = message; confirm.disabled = true; }
  }
  toggle.onclick = () => {
    if (busy) return;
    if (phone) phone.options.hidePopover();
    active = !active;
    marked.clear();
    if (!active) for (const row of list.querySelectorAll(".row[aria-pressed]")) row.removeAttribute("aria-pressed");
    refresh();
    modeChanged?.();
    if (phone) (active ? done : phone.menu).focus();
  };
  done.onclick = toggle.onclick;
  function startSelecting() {
    if (active) return;
    active = true;
    marked.clear();
    anchor = state().selected;
    modeChanged?.();
  }
  finished.onclick = () => {
    for (const s of finishedSessions(available())) mark(s);
    refresh();
  };
  // Command-click toggles and Shift-click extends from the anchor, as in a
  // Swift List selection. The first one starts the same Select mode, seeded
  // with the session that is open.
  function pick(id, range) {
    const s = available().get(id);
    if (busy || !s) return;
    const started = !active;
    startSelecting();
    if (range) {
      const ids = [...list.querySelectorAll(".row[data-session-id]")].map(row => row.dataset.sessionId);
      const [a, b] = [ids.indexOf(anchor), ids.indexOf(id)];
      marked.clear();
      for (const rowId of a < 0 ? [id] : ids.slice(Math.min(a, b), Math.max(a, b) + 1)) {
        const row = available().get(rowId);
        if (row) mark(row);
      }
    } else {
      const open = started && available().get(state().selected);
      if (open && open.id !== id) mark(open);
      if (marked.has(id)) marked.delete(id); else mark(s);
      anchor = id;
    }
    refresh();
  }
  list.addEventListener("click", event => {
    const row = event.target.closest(".row[data-session-id]");
    if (!active || !row) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    pick(row.dataset.sessionId, event.shiftKey);
  }, true);
  // The Mac row menu stays available in Select mode: it acts on the whole
  // selection when the clicked row is in it.
  for (const type of phone ? ["contextmenu", "dragstart", "keydown"] : ["dragstart"]) {
    list.addEventListener(type, event => {
      if (!active || (type === "keydown" && event.key !== "ContextMenu" &&
          !(event.shiftKey && event.key === "F10"))) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    }, true);
  }

  async function inspect(session) {
    const args = {id: session.id};
    try {
      const status = await call("WorktreeStatus", args);
      if (!status?.ok) return unchecked;
      const summary = await call("ChangeSummary", args);
      if (!summary || summary.ok === false) return unchecked;
      return summarize(status, summary);
    } catch { return unchecked; }
  }
  function summarize(status, summary) {
    const hazards = [];
    if (status.dirty || summary.files > 0) hazards.push(`${summary.files || "Some"} changed files`);
    if (status.unpushed || summary.commits > 0) hazards.push(`${summary.commits || "Some"} unpushed commits`);
    return hazards.join(", ") || cleanWorktree;
  }
  async function execute(plan) {
    if (busy || plan.invalid) return;
    busy = true;
    if (dialog.open) confirm.disabled = cancel.disabled = true;
    refresh();
    let completed = 0;
    try {
      for (const session of plan.sessions) check(plan, session);
      // Recheck every worktree before the first write: a later target's new
      // changes must not leave half a selection parked or deleted unseen.
      if (plan.hazards) for (const s of plan.sessions) {
        if (await inspect(s) !== plan.hazards.get(s.id))
          throw Error(`${s.name}: worktree status changed. Review again.`);
      }
      for (const s of plan.sessions) check(plan, s);
      const [method, flag] = actions[plan.kind];
      const failures = [];
      for (const target of plan.sessions) {
        try {
          const s = check(plan, target);
          const args = {id: s.id};
          if (flag) args.on = plan.on;
          if (plan.kind === "File") args.name = folder.value;
          if (!(flag && !!s[flag] === plan.on) && !(plan.kind === "File" && (s.folder || "") === args.name))
            await call(method, args);
          marked.delete(s.id);
          completed++;
        } catch (e) {
          // Like Swift's deleteBatch: one failed delete is reported, the rest still go.
          if (plan.kind !== "Delete") throw e;
          failures.push(`${target.name}: ${e.message || e}`);
        }
      }
      if (plan.kind === "Delete") marked.clear();
      notice(failures.length ? `Couldn't delete ${failures.length} of ${plan.sessions.length}:\n${failures.join("\n")}`
        : `${plan.kind}: ${completed} sessions processed.`);
      if (phone) {
        marked.clear();
        active = false;
        for (const row of list.querySelectorAll("[aria-pressed]")) row.removeAttribute("aria-pressed");
      }
      if (dialog.open) dialog.close();
    } catch (e) {
      const message = `${plan.kind}: ${completed} of ${plan.sessions.length} processed. ${e.message || e}`;
      if (plan.kind === "Delete" && deleteShell.open) {
        plan.invalid = message;
        throw Error(message);
      }
      if (dialog.open) invalidate(plan, message);
      else notice(message);
    } finally { busy = false; cancel.disabled = false; refresh(); }
  }
  async function prepareDelete(plan, update) {
    const items = plan.sessions.map(s => ({label: `${s.project} · ${s.name}`, detail: "Checking…"}));
    const publish = changes => update({items: [...items], ...changes});
    plan.update = update;
    publish({status: "Checking for uncommitted or unpushed work…", error: plan.invalid || ""});
    try {
      for (const [index, session] of plan.sessions.entries()) {
        check(plan, session);
        const hazard = await inspect(session);
        if (review !== plan || !deleteShell.open) return;
        plan.hazards.set(session.id, hazard);
        items[index] = {...items[index], detail: hazard === unchecked ? `⚠︎ ${hazard}` : hazard,
          warning: hazard !== cleanWorktree};
        publish();
      }
      plan.sessions.forEach(s => check(plan, s));
      const risky = items.filter(item => item.warning).length;
      publish({disabled: !!plan.invalid, status: risky
        ? `${risky} ${risky === 1 ? "session has" : "sessions have"} changes or could not be checked.`
        : "Nothing uncommitted or unpushed."});
    } catch (e) {
      invalidate(plan, e.message);
      publish({items: items.map(item => item.detail === "Checking…"
        ? {...item, detail: "Not checked", warning: true} : item), status: "Review the selection and try again."});
    }
  }

  async function begin(kind) {
    if (busy || reviewing() || review) return;
    let sessions = targets();
    if (kind === "Delete") sessions = sessions.filter(s => !s.protected);
    if (kind === "Park") sessions = sessions.filter(s => live(state().snapshot.views?.[s.id]?.state));
    if (!sessions.length) return;
    const [, flag] = actions[kind];
    const plan = {kind, sessions, on: flag && !sessions.every(s => s[flag])};
    // Like Swift, Kill tmux asks nothing: the worktree stays and Attach brings it back.
    if (flag || kind === "Park") return execute(plan);
    review = plan;
    const countLabel = `${sessions.length} ${sessions.length === 1 ? "session" : "sessions"}`;
    if (kind === "Delete") {
      const skipped = targets().filter(s => s.protected).map(s => s.name);
      const prompt = `Delete ${countLabel}?`;
      let description = "Stops live tmux sessions, removes their worktrees, and deletes branches created by Moomux.";
      if (skipped.length) description += `\n\nProtected sessions will stay: ${skipped.join(", ")}.`;
      const trigger = document.activeElement;
      plan.hazards = new Map();
      deleteShell.setAttribute("aria-label", prompt);
      hidePane(true);
      deleteShell.showModal();
      try {
        await confirmInDialog(deleteShell, {title: prompt, description, trigger,
          confirmLabel: `Delete ${countLabel}`, destructive: true, presentation: phone ? "mobile" : "desktop",
          androidBack: !!phone, review: update => prepareDelete(plan, update),
          onConfirm: () => execute(plan)});
      } catch (e) { notice(String(e.message || e)); }
      finally {
        if (deleteShell.open) deleteShell.close();
        review = null;
        if (!document.querySelector("dialog[open]")) hidePane(false);
        refresh();
        if (phone && !active) phone.menu.focus({preventScroll: true});
      }
      return;
    }

    title.textContent = `File ${sessions.length} selected ${sessions.length === 1 ? "session" : "sessions"}?`;
    error.textContent = "";
    fileList.replaceChildren(...sessions.map(s => {
      const item = document.createElement("li");
      item.textContent = `${s.project} · ${s.name}`;
      return item;
    }));
    const names = new Set([...Object.keys(state().folders || {}), ...[...available().values()].map(s => s.folder).filter(Boolean)]);
    folder.replaceChildren(new Option("None (top level)", ""), ...[...names].sort().map(n => new Option(n, n)));
    confirm.disabled = false;
    hidePane(true);
    dialog.showModal();
    refresh();
  }
  for (const kind of phone ? ["Delete"] : Object.keys(actions)) {
    const button = document.createElement("button");
    button.dataset.action = kind;
    button.onclick = () => begin(kind);
    buttons.append(button);
  }
  cancel.onclick = () => dialog.close();
  confirm.onclick = () => { if (review && !confirm.disabled) execute(review); };
  dialog.oncancel = event => { if (busy) event.preventDefault(); };
  dialog.onclose = () => { review = null; if (!document.querySelector("dialog[open]")) hidePane(false); refresh(); };
  refresh();
  const shortcuts = { archive: "Archive", kill: "Park", delete: "Delete" };
  const control = command => buttons.querySelector(`[data-action="${shortcuts[command]}"]:enabled`);
  const flags = { pin: "pinned", protect: "protected", archive: "archived" };
  return {refresh, toggle: () => toggle.click(), get active() { return active; },
    pick, act: begin,
    // What a row menu acts on: the whole selection when the row is in it.
    targetsFor(id) {
      const picked = targets();
      return active && picked.length > 1 && marked.has(id) ? picked : [available().get(id)].filter(Boolean);
    },
    selectFinished() {
      if (busy || !finishedSessions(available()).length) return;
      startSelecting();
      finished.onclick();
    },
    get hasFinished() { return !busy && finishedSessions(available()).length > 0; },
    get canReorder() { return !busy && !reviewing(); },
    shortcutActions: () => Object.fromEntries(Object.keys(shortcuts).filter(control).map(command => [command, true])),
    // Pin and Protect show their toggled title like Swift's menu: a mixed batch offers "on".
    toggleActions() {
      const sessions = targets();
      if (!sessions.length || busy || reviewing()) return {};
      return Object.fromEntries(Object.entries(flags).map(([command, flag]) =>
        [command, sessions.every(s => s[flag]) ? "off" : "on"]));
    },
    runShortcut: command => control(command)?.click(),
    get canToggle() { return !toggle.disabled; }};
}
