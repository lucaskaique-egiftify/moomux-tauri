import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import { ImageAddon } from "@xterm/addon-image";
import { WebglAddon } from "@xterm/addon-webgl";
import { Unicode11Addon } from "@xterm/addon-unicode11";
import { ClipboardAddon } from "@xterm/addon-clipboard";
import "@xterm/xterm/css/xterm.css";
import "./terminal-fonts.css";
import "./style.css";
import "./iphone-terminal-type.css";
import "./iphone-sheets.css";
import "./mac-dialogs.css";
import { mountRecentMessages } from "./screens/recent-messages-entry.js";
import { installForms } from "./forms.js";
import { autofocusNewSession, installDesktopSettings, mergeRightLinks } from "./mac-settings.js";
import { installCoreSettings } from "./mac-core-settings.js";
import "./phone-settings.css";
import { phoneUsesGhostty } from "./phone-settings.js";
import { installMacPairing } from "./mac-pair.js";
import { installKeybar } from "./keybar.js";
import { savedPhoneTerminalSize, phoneTerminalFont, installPhoneTerminalSize } from "./phone-terminal-size.js";
import { terminalThemes } from "./phone-terminal-theme.js";
import { installAndroidInput } from "./android-input.js";
import { installAndroidAppearance } from "./android-appearance.js";
import { applyAppearance } from "./appearance.js";
import { installRowActions } from "./iphone-row-gestures.js";
import { iphoneConnectionHint, parsePairingLink } from "./pairing.js";
import { sessionListState } from "./list-state.js";
import { sessionGroups } from "./list-lenses.js";
import { listFolds } from "./list-folds.js";
import { folderControls } from "./folder-controls.js";
import { installUsage } from "./usage.js";
import { installReleaseNotes } from "./release-notes.js";
import { applyPalette, knownState, stateIcon, stateLabel } from "./session-state.js";
import { drawBadge, sessionBadges } from "./session-badges.js";
import { installOrganization } from "./file-reorder.js";
import { installProjectDrag, projectGroupsInOrder } from "./mac-project-drag.js";
import { checkWords, copyText, installMacInspector, webTag } from "./mac-inspector.js";
import { installMacSessionCommands, sessionShortcutAllowed, workspaceMenuOpen } from "./mac-session-commands.js";
import { installPilotMenu } from "./pilot-row-menu.js";
import { createRowMenu, mountPhoneRowMenu } from "glass-controls";
import { confirmInDialog } from "./pilot-confirmation.js";
import { installBaseBranchBlame, installMacAlert } from "./mac-refusals.js";
import { installSessionEdit } from "./session-edit.js";
import { activateMacTerminalLink, installMacTerminalLinks, macTerminalFileReader } from "./mac-terminal-links.js";
import { installMacTerminalDrop, uploadDroppedFile } from "./mac-terminal-drop.js";
import { activatePhoneTerminalLink, installPhoneTerminalLinks, isDevServer } from "./phone-terminal-links.js";
import { openPhoneGhostty } from "./phone-ghostty.js";
import { installPhoneWindowSwipe } from "./phone-window-swipe.js";
import { installPhoneTerminalScroll } from "./phone-terminal-scroll.js";
import { installPhoneDrawers } from "./phone-drawer.js";
import { installAndroidSelectSheets } from "./android-select-sheet.js";
import { installPhoneSelection } from "./phone-selection.js";
import { installMacXtermSwipe } from "./mac-xterm-swipe.js";
import { installDesktopToolbar } from "./mac-toolbar.js";
import { mountToolbarRefresh } from "glass-controls";
import { installParkedAttach } from "./parked-attach.js";
import { installSessionBatch } from "./session-batch.js";
import { installPullRefresh } from "./phone-pull-refresh.js";
import { normalizeHost } from "./host.js";
import { store } from "./store.js";
import { mountComputers } from "./screens/computers-entry.js";
import { checkAppUpdate } from "./app-update.js";
import { importSwiftSettings } from "./swift-import.js";

const { invoke, Channel } = window.__TAURI__.core;
const $ = id => document.getElementById(id);
const notices = mountRecentMessages($("recent-messages-root"), () => store.pane);
const updateListState = sessionListState($("list-state"), () => sessionAction("Config"), draw,
  window.moomuxDesktop && /\bMacintosh\b/.test(navigator.userAgent) ? () => openDesktopSettings() : undefined);
const desktop = !!window.moomuxDesktop;
const macDesktop = desktop && /\bMacintosh\b/.test(navigator.userAgent);
// The desktop styles retain their original selector. AppKit-only layout and
// native integrations are gated separately.
document.documentElement.classList.toggle("mac-settings", desktop);
document.documentElement.classList.toggle("mac-desktop", macDesktop);
const desktopToolbar = desktop && installDesktopToolbar($, refreshWorkspace, macDesktop);
let themeCatalogue;
function readThemes() {
  return themeCatalogue ??= sessionAction("Themes").then(reply =>
    Array.isArray(reply?.themes) ? reply.themes.filter(t => t?.name) : []).catch(() => []);
}
const updateCoreSettings = desktop ? installCoreSettings(sessionAction, readThemes,
  macDesktop && !store.host && window.moomuxLocalSocket ? () => invoke("choose_project_folder") : null) : null;
const openTag = url => invoke("open_inspector_tag", {url, mergeRight:mergeRightLinks()});
const openRowTag = macDesktop && (url => openTag(url).catch(error => showNotice(String(error))));
const macMenu = macDesktop && createRowMenu();
let macMenuOccludedPane;
function setMacMenuBounds(rects) {
  const target = rects.length ? store.pane : null;
  // Selection may have switched panes before the Inspector dismisses its menu.
  if (target !== macMenuOccludedPane) macMenuOccludedPane?.setOcclusions?.([]);
  target?.setOcclusions?.(rects);
  macMenuOccludedPane = target;
  requestAnimationFrame(() => updateSessionCommands?.());
}
const desktopInspector = desktop && installMacInspector($, sessionAction, macDesktop ? openTag : null,
  macDesktop && !store.host && window.moomuxLocalSocket ? options => invoke("open_local_diff_tool", options) : null,
  macDesktop, macDesktop ? {
    plain: session => folds.config.projects?.[session.project]?.kind === "plain",
    hint: showHint, mergeRight: mergeRightAvailable, openMergeRight: session => openMergeRight(session),
    renderer: id => panes.get(id)?.rendererLabel,
    linkMenu: macMenu, onLinkMenuBounds: setMacMenuBounds,
  } : {});
// Swift's installedMergeRightLink: the PR link, else the ticket's, when an installed app opens it.
// The native side owns the check; keep its answer per tag pair so menus can stay synchronous.
const mergeRightKnown = new Map();
function mergeRightAvailable(session) {
  if (!macDesktop || !session) return false;
  const { pr, ticket } = session;
  const key = JSON.stringify([pr || "", ticket || ""]);
  if (!mergeRightKnown.has(key)) {
    mergeRightKnown.set(key, false);
    if (/^https:\/\/(github\.com\/[^/]+\/[^/]+\/pull\/|app\.asana\.com\/)/i.test(pr || ticket || "")) {
      invoke("mergeright_link", { pr: pr || null, ticket: ticket || null, open: false })
        .then(ok => { if (ok === true) { mergeRightKnown.set(key, true); updateInspector(); } }, () => {});
    }
  }
  return mergeRightKnown.get(key);
}
const openMergeRight = session => invoke("mergeright_link", { pr: session.pr || null, ticket: session.ticket || null, open: true })
  .then(opened => { if (!opened) throw Error("Couldn’t open MergeRight."); });
function showHint(id, text) {
  createHints.set(id, text);
  if (store.selected === id) details();
}
async function reviewSession(id) {
  const reply = await sessionAction("Review", { id });
  showHint(id, reply?.hint || "Opened a review window.");
}
const localSocket = !!window.moomuxLocalSocket;
let parkedLaunch = null;
const updateDesktopConnection = desktop ? installMacPairing({
  local: localSocket && !store.host, host: store.host, call: sessionAction, choose: chooseComputer,
  macDesktop,
}) : null;
let watchRetry = 0;
let phoneNotices;
let watchDisconnects = 0;
let infoInstance = null;
const panes = new Map();
// An ended local tmux client must not take the session back on a Watch
// refresh or a sidebar visit. Only the explicit Attach button clears this.
const manualAttach = new Set();
const manualDetach = new Set(); // The Detach command only: leaving the session forgets it.
let listSignature;
let projectEmoji = Object.create(null);

function addProjectEmoji(heading, project) {
  const glyph = projectEmoji[project];
  if (!glyph) return;
  const icon = document.createElement("span");
  icon.className = "project-emoji";
  icon.setAttribute("aria-hidden", "true");
  icon.textContent = glyph;
  heading.prepend(icon);
}

const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const iosClient = ios && !desktop;
// First launch after replacing the Swift app: adopt its saved settings, then restart the page once.
// Only the iOS and macOS apps register `swift_defaults`.
// start() waits for it: a reload mid-startup would drop an attach, a dialog, or a pairing
// link already taken from the native queue.
const swiftImport = macDesktop || iosClient
  ? importSwiftSettings(invoke).then(changed => { if (changed) location.reload(); return changed; }, () => false)
  : Promise.resolve(false);
const android = !desktop && /\bAndroid\b/i.test(navigator.userAgent);
const phoneClient = iosClient || android;
const updateParkedPicker = (desktop || phoneClient) &&
  installParkedAttach($("attach"), sessionAction, launchParked, phoneClient);
const nativePhone = iosClient && !!window.moomuxPhoneRefresh;
const phoneGhosttyBridge = nativePhone && window.webkit?.messageHandlers?.moomuxPhoneGhostty;
const phoneListToolbar = android || (iosClient && /iPhone|iPod/.test(navigator.userAgent));
const terminalReader = $("terminal-screen-reader");
if (desktop || phoneClient) {
  // xterm changes its IME/input handling in screen reader mode. Keep ordinary
  // typing unchanged unless the user asks for accessible rows and announcements.
  terminalReader.parentElement.hidden = false;
  terminalReader.checked = localStorage.getItem("terminalScreenReader") === "true";
  terminalReader.onchange = () => {
    localStorage.setItem("terminalScreenReader", String(terminalReader.checked));
    for (const openPane of panes.values()) openPane.setScreenReader?.(terminalReader.checked);
  };
  const about = $("about-sheet");
  $("about").hidden = false;
  $("about").onclick = () => {
    if (document.querySelector("dialog[open]")) return;
    store.pane?.hide(true);
    const template = about.querySelector("template");
    template.after(template.content.cloneNode(true));
    about.showModal();
  };
  about.onclose = () => {
    about.querySelector("iframe")?.remove();
    if (!document.querySelector("dialog[open]")) store.pane?.hide(false);
  };
}
const updateReleaseNotes = desktop || phoneClient ? installReleaseNotes(desktop, hidden => store.pane?.hide(hidden), phoneClient ? () => {
  if (document.querySelector("dialog[open]")) return false;
  $("phone-notes").showModal();
  return true;
} : undefined) : null;
// The App Store build updates through the App Store, not Homebrew.
if (macDesktop && !window.moomuxSandboxed) checkAppUpdate();
// Every xterm.js terminal (and the iPhone's Ghostty) takes its colors from the core's Ghostty config.
// The Mac's own Ghostty panes read the local config instead.
const terminalColors = terminalThemes(() => sessionAction("GhosttyConfig"));
let phoneProjects, phoneNavigation = 0, phoneRequest;
let refreshManageActions;
function phoneGitActions(session) {
  const changes = Boolean(session && store.online && !store.switching && phoneProjects?.[session.project]?.kind !== "plain");
  return { changes, review: changes && canAttach(store.snapshot.views[session.id]) };
}

async function runPhoneGit(id, method, fromPane) {
  const session = store.snapshot.sessions?.find(s => s.id === id);
  function allowed() {
    const available = phoneGitActions(store.snapshot.sessions?.find(s => s.id === id));
    return method === "Review" ? available.review : available.changes;
  }
  if (!allowed() || phoneRequest?.navigation === phoneNavigation) return;
  const request = { navigation: phoneNavigation };
  phoneRequest = request;
  const current = () => phoneRequest === request && phoneNavigation === request.navigation &&
    (!fromPane || store.pane === fromPane) && allowed() && !document.querySelector("dialog[open]");
  details();
  try {
    if (method === "Diff") await showChanges(session, current, fromPane?.restoreChangesFocus);
    else {
      const reply = await sessionAction("Review", { id });
      createHints.set(id, reply?.hint || "Opened a review window.");
      if (current()) {
        if (store.showingPaneDetails) $("back").click();
        else selectSession(id);
      }
    }
  } catch (error) { if (current()) showNotice(String(error)); }
  finally {
    if (phoneRequest === request) phoneRequest = null;
    details();
  }
}
$("phone-changes").onclick = () => runPhoneGit(store.selected, "Diff");
$("pane-changes").onclick = () => runPhoneGit(store.selected, "Diff", store.pane);
$("phone-review").onclick = () => runPhoneGit(store.selected, "Review");
const lens = $("folder-first");
const supportsLenses = desktop || phoneClient;
const updateUsage = supportsLenses ? installUsage($, desktop, () => ({
  online: store.online && !store.switching, name: computerName(store.activeComputer) || "the connected computer",
})) : null;
let refreshListConfig;
const folds = listFolds(sessionAction, draw, showNotice, () => refreshListConfig(true));
let phoneBatch;
const showAlert = macDesktop ? installMacAlert(hidden => store.pane?.hide?.(hidden)) : null;
if (macDesktop) installBaseBranchBlame($("create-sheet"));
const macBatch = macDesktop ? installSessionBatch({
  list: $("sessions"), state: () => ({online: store.online && !store.switching && !store.snapshot.err, snapshot: store.snapshot, folders: folds.config.folders, selected: store.selected}),
  call: sessionAction, notice: showNotice, hidePane: hidden => store.pane?.hide?.(hidden),
  modeChanged: () => updateSessionCommands?.(),
}) : null;
const folderHeader = supportsLenses ? folderControls({
  $, mac: desktop, state: () => ({ online: store.online && !store.switching, sessions: store.snapshot.sessions, folders: folds.config.folders }),
  call: sessionAction, refresh: () => refreshListConfig(true), hideSurface: hidden => store.pane?.hide?.(hidden),
}) : heading => heading;
function matchesFilter(session, query, archived) {
  return query ? session.name.toLowerCase().includes(query) : Boolean(session.archived) === archived;
}
const organization = supportsLenses && installOrganization({
  $, mac: desktop, phone: phoneClient, call: sessionAction, notice: showNotice,
  canDragOnPhone: () => phoneBatch?.canReorder,
  refreshConfig: () => refreshListConfig(true),
  hideSurface: hidden => store.pane?.hide?.(hidden),
  state() {
    const query = $("search").value.trim().toLowerCase();
    const archived = $("archived").checked;
    return { online: store.online && !store.switching && !store.snapshot.err, host: store.host, snapshot: store.snapshot, folderFirst: lens.checked, config: folds.config,
      matches: s => matchesFilter(s, query, archived) };
  },
});
const sessionEdit = supportsLenses && installSessionEdit({ $, mac: desktop, call: sessionAction,
  lookup: id => store.online && !store.switching && !phoneBatch?.active && store.snapshot.sessions?.find(s => s.id === id),
  hideSurface: hidden => store.pane?.hide?.(hidden) });
if (macDesktop) installProjectDrag({
  list: $("sessions"), enabled: () => store.online && !store.switching && !store.snapshot.err && !macBatch.active,
  config: () => folds.config, call: sessionAction, refresh: () => refreshListConfig(true), notice: showNotice,
});
const refreshMacMenu = macDesktop && installPilotMenu($("sessions"),
  id => store.online && !store.switching && store.snapshot.sessions?.find(s => s.id === id),
  session => {
    const { id } = session;
    const links = [["Ticket", session.ticket], ["Pull Request", session.pr]].flatMap(([label, tag]) => {
      const url = webTag(tag);
      return url ? [{ label, identity: url, group: "links", run: () => openTag(url) }] : [];
    });
    if (mergeRightAvailable(session)) {
      links.push({ label: "Open in MergeRight", identity: [session.pr, session.ticket], group: "links",
        run: () => openMergeRight(session) });
    }
    const actions = sessionActions(session);
    const attached = panes.get(id);
    const command = (label, key, group) => ({
      label, group, disabled: !actions[key], identity: actions[key],
      run: () => runSessionCommand(key, id, actions[key], true),
    });
    const folder = name => ({
      label: name || "None", group: name ? "folders" : "none", identity: name,
      disabled: (session.folder || "") === name, run: () => organization.file(id, name),
    });
    // Inside a multi-selection the menu acts on all of it, as Swift's does, and
    // drops what only makes sense for one session.
    const batch = macBatch.targetsFor(id);
    if (batch.length > 1) {
      const all = flag => batch.every(s => s[flag]);
      const toggle = (flag, kind, on, off) => ({ label: all(flag) ? off : on, identity: all(flag),
        run: () => macBatch.act(kind) });
      const paths = batch.map(s => s.worktree_path).filter(Boolean);
      const alive = batch.some(s => ["working", "background", "done", "needs-input"].includes(store.snapshot.views[s.id]?.state));
      const filing = name => ({ label: name || "None", group: name ? "folders" : "none",
        identity: [name, batch.map(s => s.id)], disabled: batch.every(s => (s.folder || "") === name),
        run: async () => {
          for (const s of batch) if ((s.folder || "") !== name) await sessionAction("SetSessionFolder", { id: s.id, name });
          refreshListConfig(true);
        } });
      return [
        { label: "Folder", children: [filing(""), ...organization.folderNames().map(filing)] },
        toggle("pinned", "Pin", "Pin to Top", "Unpin"),
        toggle("protected", "Protect", "Protect from Deletion", "Unprotect"),
        toggle("archived", "Archive", "Archive", "Unarchive"),
        { label: "Copy Paths", group: "tools", identity: paths, disabled: !paths.length,
          run: () => copyText(paths.join("\n")) },
        { label: "Kill tmux", group: "end", identity: alive, disabled: !alive, run: () => macBatch.act("Park") },
        { label: `Delete ${batch.length} Sessions…`, group: "end", identity: batch.map(s => s.protected),
          disabled: batch.every(s => s.protected), run: () => macBatch.act("Delete") },
      ];
    }
    return [
      ...links,
      { label: "Folder", children: [folder(""), ...organization.folderNames().map(folder),
        { label: "New Folder…", group: "create", run: () => organization.openNewFolder(id) }] },
      command(session.pinned ? "Unpin" : "Pin to Top", "pin"),
      { label: session.protected ? "Unprotect" : "Protect from Deletion",
        run: () => sessionAction("SetSessionProtected", { id, on: !session.protected }) },
      command(session.archived ? "Unarchive" : "Archive", "archive"),
      command("Edit Session…", "edit"), command("Tags…", "tags"),
      command("Open in Diff Tool", "diff", "tools"), command("Review in tmux", "review", "tools"),
      { label: "Copy Path", group: "tools", identity: session.worktree_path,
        disabled: !session.worktree_path, run: () => copyText(session.worktree_path) },
      command("Move Up", "up", "tools"), command("Move Down", "down", "tools"),
      ...(attached ? [{ label: "Detach from tmux", group: "terminal", identity: attached.instance,
        run: () => detachPane(id) }] : []),
      command("Kill tmux", "kill", "end"), command("Delete Session…", "delete", "end"),
    ];
  }, showAlert, setMacMenuBounds, { menu: macMenu });
let sidebarSteps = {};
function updateSidebarSteps(groups) {
  const all = [], visible = new Set();
  for (const group of groups) {
    for (const { id, subgroup } of group.sessions) {
      all.push(id);
      if (!group.folded && !group.subgroups[subgroup]?.folded) visible.add(id);
    }
  }
  sidebarSteps = {};
  if (!visible.size) return;
  const index = all.indexOf(store.selected);
  const first = visible.values().next().value;
  if (index < 0) sidebarSteps = { next: first, previous: first };
  else {
    const others = [...all.slice(index + 1), ...all.slice(0, index)];
    sidebarSteps = { next: others.find(id => visible.has(id)) ?? first,
      previous: others.reverse().find(id => visible.has(id)) ?? first };
  }
}
function sessionActions(session) {
  const { id } = session;
  const actions = { edit: true, tags: true, pin: session.pinned ? "off" : "on",
    archive: session.archived ? "off" : "on" };
  if (!session.protected) actions.delete = true;
  if (["working", "background", "done", "needs-input"].includes(store.snapshot.views[id]?.state)) {
    actions.kill = true;
    if (folds.config.projects && folds.config.projects[session.project]?.kind !== "plain") actions.review = true;
  }
  if (!store.host && localSocket && session.worktree_path?.startsWith("/") && $("diff-tool-path").value.trim()) {
    actions.diff = { id, executable: $("diff-tool-path").value.trim(),
      arguments: $("diff-tool-args").value.split("\n").filter(Boolean), worktree: session.worktree_path };
  }
  if (folds.config.projects) {
    const up = organization.moveOrder(id, -1), down = organization.moveOrder(id, 1);
    if (up) actions.up = up;
    if (down) actions.down = down;
  }
  return actions;
}
function sessionMenuState() {
  if (!store.online || store.switching) return null;
  // Select mode: these act on the marked sessions, like Swift's multi-selection.
  if (macBatch?.active) return { actions: { ...macBatch.shortcutActions(), ...macBatch.toggleActions(),
    ...(macBatch.hasFinished ? { "select-finished": true } : {}) } };
  const session = store.snapshot.sessions?.find(s => s.id === store.selected);
  const actions = { find: true, ...sidebarSteps, ...(session && sessionActions(session)) };
  if (session) {
    actions.protect = session.protected ? "off" : "on";
    if (folds.config.projects) actions.collapse = true;
  }
  if (macBatch.hasFinished) actions["select-finished"] = true;
  if (session && mergeRightAvailable(session)) actions.merge = [session.pr, session.ticket].filter(Boolean);
  if (session && actions.kill && !store.pane) actions.attach = true;
  return { id: session?.id ?? null, actions };
}
function runSessionCommand(command, id, value, fromRowMenu = false) {
  if (!fromRowMenu && macBatch.active) {
    if (["archive", "kill", "delete"].includes(command)) return macBatch.runShortcut(command);
    if (command === "pin" || command === "protect") return macBatch.act(command === "pin" ? "Pin" : "Protect");
  }
  switch (command) {
    case "select-finished": return macBatch.selectFinished();
    case "protect": return sessionAction("SetSessionProtected", { id, on: value === "on" });
    case "collapse": {
      const session = store.snapshot.sessions.find(s => s.id === id);
      if (!session) return;
      return sessionAction("SetProjectCollapsed", { project: session.project,
        on: !folds.config.projects?.[session.project]?.collapsed }).then(() => refreshListConfig(true));
    }
    case "settings": return openDesktopSettings();
    case "new": return $("new").click();
    case "refresh": return refreshWorkspace();
    case "sidebar": return desktopToolbar.toggleSidebar();
    case "group": return lens.click();
    case "show-archived": return $("archived").click();
    case "attach": return openPane(true);
    case "detach": return detachPane();
    case "info": return $("terminal-info").click();
    case "terminal-actions": return $("manage").click();
    case "recent-messages": return notices.open();
    case "zoom-in": case "zoom-out": case "zoom-reset": return store.pane?.zoom?.(command);
    case "computer": return chooseComputer();
    case "about": return $("about").click();
    case "select-sessions": return macBatch.toggle();
    case "next": case "previous": return selectSession(value);
    case "find": return focusSearch();
    case "edit": case "tags": return sessionEdit.open(id, command === "tags");
    case "up": case "down": return organization.move(id, command === "up" ? -1 : 1);
    case "pin": case "archive":
      return sessionAction(command === "pin" ? "SetSessionPinned" : "SetSessionArchived", { id, on: value === "on" });
    case "review": return reviewSession(id);
    case "kill": return sessionAction("KillTmux", { id });
    case "diff": return invoke("open_local_diff_tool", { id, executable: value.executable, arguments: value.arguments });
    case "delete": return askDelete(store.snapshot.sessions.find(s => s.id === id));
  }
}
const updateSessionCommands = macDesktop ? installMacSessionCommands(sessionMenuState,
  () => store.pane === panes.get(store.selected) && !store.switching ? store.pane : null, runSessionCommand, showAlert, () => ({
    about: true, "recent-messages": true, "show-archived": $("archived").checked ? "on" : "off",
    ...(innerWidth >= 651 ? { sidebar: true } : {}),
    ...(store.snapshot.folder_rows?.length ? { group: store.folderFirst ? "project" : "folder" } : {}),
    ...(store.switching ? {} : { computer: true, refresh: true }),
    ...(store.online && !store.switching ? { new: true } : {}),
    ...(store.pane && panes.get(store.selected) === store.pane && !$("terminal").hidden ? {
      detach: true, ...(store.online && !store.switching ? { info: true, "terminal-actions": true } : {}),
    } : {}),
    ...(macBatch.canToggle ? { "select-sessions": macBatch.active ? "finish" : "start" } : {}),
  })) : null;
if (macDesktop) document.addEventListener("keydown", event => {
  if (macBatch?.active || window.webkit?.messageHandlers?.moomuxSessionMenu ||
      !(event.metaKey && event.ctrlKey) || event.shiftKey || event.altKey || event.defaultPrevented ||
      !["ArrowUp", "ArrowDown"].includes(event.key) || !sessionShortcutAllowed() || !store.selected) return;
  event.preventDefault();
  if (!event.repeat) organization.move(store.selected, event.key === "ArrowUp" ? -1 : 1);
});
const folderProjects = $("folder-projects");
folderProjects.checked = localStorage.getItem("showFolderProjects") === "true";
folderProjects.onchange = () => {
  localStorage.setItem("showFolderProjects", String(folderProjects.checked));
  draw();
};
$("lens-control").hidden = !supportsLenses;
lens.onchange = () => {
  store.folderFirst = lens.checked;
  localStorage.setItem("folderFirst", String(store.folderFirst));
  draw();
};
if (macDesktop) {
  lens.setAttribute("aria-keyshortcuts", "Meta+Shift+F");
  document.addEventListener("keydown", event => {
    if (window.webkit?.messageHandlers?.moomuxSessionMenu ||
        event.key.toLowerCase() !== "f" || !event.metaKey || !event.shiftKey || event.altKey || event.ctrlKey ||
        event.defaultPrevented || event.isComposing || document.querySelector("dialog[open]") || lens.disabled) return;
    event.preventDefault();
    lens.click();
  });
}
// A selected session leaves the list interactive in the wide phone layout.
const phoneRowSession = id => store.online && !store.switching && !phoneBatch?.active &&
  store.snapshot.sessions?.find(s => s.id === id);
const phoneRowActions = phoneClient && installRowActions($("sessions"), {
  lookup: phoneRowSession,
  details: id => selectSession(id, { detailsOnly: true }), call: sessionAction, notice: showNotice,
  gitActions: phoneGitActions, runGit: runPhoneGit,
});
const refreshPhoneRowMenu = phoneClient ?
  installPilotMenu($("sessions"), phoneRowSession, phoneRowActions, showNotice, undefined, { phone: true }) : null;
if (android) installAndroidAppearance();
applyAppearance();
if (android) installAndroidSelectSheets();
// The shared phone styles use the original .ios selector. Native
// integrations below still use the actual platform or capability.
document.documentElement.classList.toggle("ios", ios || android);
// A touch should not leave a focus ring behind (Android draws one on a tapped
// picker or button); Tab on a hardware keyboard brings the rings back.
if (ios || android) {
  const root = document.documentElement;
  root.classList.add("touch-input"); // Touch-first: no ring on a sheet that opens at launch.
  addEventListener("pointerdown", e => root.classList.toggle("touch-input", e.pointerType !== "mouse"), true);
  // Tab, not any key: on-screen keyboards send keydown while typing too.
  addEventListener("keydown", e => { if (e.key === "Tab") root.classList.remove("touch-input"); }, true);
}
if ((ios || android) && window.visualViewport) {
  const viewport = window.visualViewport;
  const root = document.documentElement;
  const fitKeyboard = () => {
    root.style.setProperty("--viewport-height", `${viewport.height}px`);
    if (phoneClient) {
      root.style.setProperty("--viewport-top", `${viewport.offsetTop}px`);
      // The layout viewport keeps its home-indicator inset even when the
      // docked software keyboard covers it. Ignore small browser chrome changes.
      root.classList.toggle("docked-keyboard", viewport.scale === 1 && root.clientHeight - viewport.height > 80);
    }
  };
  viewport.addEventListener("resize", fitKeyboard);
  if (phoneClient) {
    viewport.addEventListener("scroll", fitKeyboard);
    window.addEventListener("resize", fitKeyboard);
  }
  fitKeyboard();
}

let phoneListScroll = 0;
function selectSession(id, { detailsOnly = false, autoAttach = true, explicit = false } = {}) {
  if (store.showingPaneDetails && store.selected === id && !detailsOnly) {
    $("back").click();
    return;
  }
  phoneNavigation++;
  if (store.selected !== id) {
    // Swift re-attaches on the next selection after a manual Detach.
    if (macDesktop && manualDetach.delete(store.selected)) manualAttach.delete(store.selected);
    if (window.moomuxDesktop) store.pane?.hide(true, { switchingSession: true });
    else closePane();
    store.pane = panes.get(id) || null;
    $("terminal").hidden = !store.pane;
    $("placeholder").hidden = !!store.pane;
    $("detach").hidden = !store.pane;
    if (store.pane) store.pane.hide(false);
    $("pane-error").textContent = "";
  }
  if (detailsOnly) closePane();
  store.selected = id;
  if (macDesktop) invoke("set_waiting_selection", {host: store.host, id}).catch(console.error);
  if (phoneClient && history.state?.phoneSession !== id) {
    const route = {phoneSession:id, host: store.host};
    if (document.body.classList.contains("selected")) history.replaceState(route, "");
    else history.pushState(route, "");
  }
  if (phoneClient && !document.body.classList.contains("selected")) phoneListScroll = $("sessions").scrollTop;
  document.body.classList.add("selected");
  draw();
  if (autoAttach && (explicit || !manualAttach.has(id)) && !detailsOnly && !store.pane && canAttach(store.snapshot.views[id]) &&
      (phoneClient || matchMedia("(min-width:651px)").matches)) openPane(explicit);
}

if (macDesktop) window.addEventListener("moomux-select-waiting", ({detail}) => {
  if (!store.online || store.switching || detail?.host !== store.host) return;
  const session = store.snapshot.sessions?.find(s => s.id === detail.id);
  if (!session || session.archived || store.snapshot.views[session.id]?.state !== "needs-input") return;
  // Raise the existing pane or show details. Menu selection never creates an attach.
  selectSession(session.id, { autoAttach: false });
});

function updateWaitingMenuEmoji() {
  const emoji = localStorage.getItem("showMenuBarEmoji") === "false" ? {} : projectEmoji;
  if (store.online && !store.switching) invoke("set_waiting_menu_emoji", {host: store.host, emoji}).catch(console.error);
}

function canAttach(view) {
  if (!store.online || !view || (phoneClient && !view.state)) return false;
  return view.state !== "parked";
}

const createHints = new Map();
// A parked restart's hint opens the info panel once. A create hint shows as a toast instead.
const revealHints = new Set();
function updateInspector(forceSummary = false) {
  notices.syncPane();
  phoneNotices?.visible();
  updateSessionCommands?.();
  if (phoneClient) {
    const terminalVisible = store.pane && !store.showingPaneDetails;
    for (const id of ["pane-details", "pane-new", "pane-computer", "pane-detach"]) {
      $(id).hidden = !terminalVisible;
    }
    $("pane-browser").hidden = !terminalVisible || !iosClient;
    $("pane-attach-files").hidden = !terminalVisible || !store.pane.pickFiles;
    const label = terminalVisible ? "More" : "Actions…";
    $("manage").setAttribute("aria-label", label);
    $("manage").title = label;
  }
  if (!desktopInspector) return;
  const session = store.snapshot.sessions?.find(s => s.id === store.selected);
  const attached = store.pane && panes.get(store.selected) === store.pane && session && !$("terminal").hidden;
  const info = $("terminal-info");
  info.hidden = !attached;
  info.disabled = !store.online || store.switching;
  if (!attached || info.disabled || infoInstance !== store.pane.instance) infoInstance = null;
  info.setAttribute("aria-expanded", String(!!infoInstance));
  $("detail").classList.toggle("attached-info", !!infoInstance);
  $("placeholder").hidden = !$("terminal").hidden && !infoInstance;
  desktopInspector(!$("placeholder").hidden && session, store.snapshot.views[store.selected], store.online && !store.switching, forceSummary);
}

let refreshingWorkspace = false;
async function refreshWorkspace() {
  if (refreshingWorkspace || store.switching) return;
  refreshingWorkspace = true;
  const original = store.pane;
  const button = $(desktop ? "mac-refresh" : "phone-refresh");
  button?.setAttribute("aria-busy", "true");
  try {
    await Promise.all([invoke("refresh_watch", {host: store.host}), refreshListConfig?.(true)]);
    updateInspector(true);
  } catch (error) { showNotice(String(error)); }
  finally {
    refreshingWorkspace = false;
    button?.removeAttribute("aria-busy");
  }
  if (original && store.pane === original && document.activeElement === button) store.pane.hide(false);
}

if (desktop) {
  const actions = $("manage");
  if (macDesktop) {
    actions.title = "Session actions (⌥⇧⌘A; Escape to return)";
    actions.setAttribute("aria-keyshortcuts", "Meta+Alt+Shift+A");
    actions.setAttribute("aria-description", actions.title);
  }
  const info = $("terminal-info");
  if (!macDesktop) {
    info.title = "Session details";
    info.removeAttribute("aria-keyshortcuts");
  }
  info.onclick = () => {
    if (!store.pane || info.hidden || info.disabled || workspaceMenuOpen()) return;
    infoInstance = infoInstance ? null : store.pane.instance;
    updateInspector();
    store.pane.hide(false); // Keep the attached renderer as the keyboard target.
  };
  if (macDesktop) document.addEventListener("keydown", event => {
    if ((window.moomuxNativeMacMenus && window.webkit?.messageHandlers?.moomuxSessionMenu) ||
        event.key.toLowerCase() !== "i" || !event.metaKey || event.ctrlKey || event.altKey || event.shiftKey ||
        event.defaultPrevented || event.isComposing || info.hidden || info.disabled ||
        workspaceMenuOpen()) return;
    const focus = document.activeElement;
    if (!focus.closest("#terminal .xterm-helper-textarea") &&
        (focus.closest("input, textarea, select, iframe") || focus.isContentEditable)) return;
    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat) info.click();
  }, { capture: true });
}

const phoneTag = iosClient && {
  url: value => webTag(value?.trim()),
  mergeTarget: (pr, ticket) => mergeRightLinks() && invoke("phone_merge_target", { pr, ticket }),
  open: (url, mergeRight = false) => invoke("phone_terminal_link", { destination: { web: { url } }, mergeRight }),
};
let detailLinkKey;
function updateDetailLinks(session) {
  const pr = phoneTag.url(session?.pr);
  const ticket = phoneTag.url(session?.ticket);
  const key = JSON.stringify([session?.id, ticket, pr, mergeRightLinks()]);
  if (detailLinkKey === key) return;
  detailLinkKey = key;
  const link = (id, url, merge = false) => {
    const anchor = $(id);
    anchor.hidden = !url;
    anchor.removeAttribute("href");
    if (url) anchor.href = url;
    anchor.onclick = event => {
      event.preventDefault();
      if (url && key === detailLinkKey) phoneTag.open(url, merge).catch(showNotice);
    };
  };
  link("detail-ticket-link", ticket);
  link("detail-pr-link", pr);
  link("detail-merge-link", null);
  $("detail-links").hidden = !ticket && !pr;
  if (ticket || pr) Promise.resolve(phoneTag.mergeTarget(pr, ticket)).then(url => {
    if (key === detailLinkKey && url && (url === ticket || url === pr)) link("detail-merge-link", url, true);
  }).catch(() => {});
}

let detailStatusKey;
function updateDetailStatus(session, view) {
  const key = session && store.online && !store.switching && !$("placeholder").hidden &&
    document.body.classList.contains("selected") ?
    JSON.stringify([store.host, session.id, view?.git_ok, view?.dirty, view?.unpushed]) : null;
  if (key === detailStatusKey) return;
  detailStatusKey = key;
  const row = $("detail-change-status");
  row.hidden = true;
  if (!key) return;
  // Row taps can open a terminal in this same turn; only inspect a visible destination.
  queueMicrotask(async () => {
    if (key !== detailStatusKey || $("placeholder").hidden) return;
    try {
      const args = {id:session.id};
      const status = await sessionAction("WorktreeStatus", args);
      if (key !== detailStatusKey || !status) return;
      const summary = await sessionAction("ChangeSummary", args);
      if (key !== detailStatusKey) return;
      const files = summary?.ok && summary.files;
      const commits = summary?.ok && summary.commits;
      const text = [
        files ? `${files} file${files === 1 ? "" : "s"} changed` : status.dirty && "uncommitted changes",
        commits ? `${commits} commit${commits === 1 ? "" : "s"} unpushed` : status.unpushed && "unpushed commits",
      ].filter(Boolean).join(", ");
      row.querySelector("b").textContent = text || "clean";
      row.hidden = !text && !status.ok;
    } catch { /* Older cores may not provide worktree metadata. */ }
  });
}

function details() {
  refreshManageActions?.();
  const session = (store.snapshot.sessions || []).find(s => s.id === store.selected);
  const view = store.snapshot.views[store.selected];
  updateInspector();
  $("title").textContent = session?.name || (desktop ? "moomux" : "Workspace");
  if (desktop && session) $("title").dataset.stateLabel = stateLabel(view);
  else delete $("title").dataset.stateLabel;
  const saying = session && supportsLenses && (view?.quip || (phoneClient ? stateLabel(view) : ""));
  $("selected-quip").hidden = !saying;
  $("selected-quip").firstElementChild.textContent = saying || "";
  $("selected-quip").title = saying || "";
  $("heading").textContent = session?.name || (desktop ? "No session selected" : "Select a session");
  const line = (label, text, parent = $("description")) => {
    if (!phoneClient) return parent.append(document.createElement("br"), `${label}: ${text}`);
    const row = document.createElement("span");
    row.className = "context-row";
    const name = document.createElement("span");
    name.textContent = label;
    const value = document.createElement("b");
    value.textContent = text;
    row.append(name, value);
    parent.append(row);
    return value;
  };
  if (phoneClient && session) {
    $("description").replaceChildren();
    const label = stateLabel(view);
    line("State", label).prepend(stateIcon(knownState(view?.state), label));
    if (view?.quip) line("Doing", view.quip);
    line("Project", session.project);
    line("Branch", session.branch || "");
    line("Agent", session.agent || "claude");
    // Which renderer draws this session's open terminal: Ghostty, or xterm.js with WebGL or DOM.
    const drawing = panes.get(session.id)?.rendererLabel;
    if (drawing) line("Terminal", drawing);
    if (session.dangerous) {
      const warning = document.createElement("strong");
      warning.className = "permission-warning";
      warning.textContent = "⚠ Permissions skipped";
      $("description").append(warning);
    }
  } else {
    $("description").textContent = session
      ? `${session.project} · ${view?.label || view?.state || "Unknown status"}`
      : desktop ? "" : "Choose a session to see its status and terminal.";
    if (session?.branch) line("Branch", session.branch);
  }
  if (phoneClient) {
    const prompt = session && (view?.prompt || session.prompt) || "";
    const text = $("first-prompt-text");
    // Replacing the text node on every Watch would interrupt selection to copy.
    if (text.textContent !== prompt) text.textContent = prompt;
    $("phone-first-prompt").hidden = !prompt;
  }
  const pr = session && view?.pr;
  const prFields = phoneClient ? $("detail-pr-fields") : $("description");
  if (phoneClient) {
    $("detail-pr").hidden = !pr;
    prFields.replaceChildren();
  }
  if (pr) {
    if (!phoneClient) prFields.append(document.createElement("br"), "Pull Request");
    // The same words as the Mac inspector's PR status, in Title Case.
    const word = (value, names = {}) => names[value] || (value ? value[0] + value.slice(1).toLowerCase() : "Unknown");
    line("State", word(pr.state), prFields);
    line("Checks", checkWords[pr.ci] ? checkWords[pr.ci][0].toUpperCase() + checkWords[pr.ci].slice(1) : word(pr.ci), prFields);
    line("Mergeable", word(pr.mergeable, { MERGEABLE: "Yes", CONFLICTING: "Conflicts" }), prFields);
    if (pr.unresolved > 0) line("Unresolved", pr.unresolved, prFields);
  }
  const parked = updateParkedPicker && session && store.online && !store.pane && view?.state === "parked";
  $("attach").hidden = !session || (!canAttach(view) && !parked);
  $("attach").disabled = !!parkedLaunch || store.switching;
  if (phoneClient) {
    const attach = $("attach");
    const label = parked ? "Resume" : "Attach";
    if (attach.textContent !== label) {
      attach.textContent = label;
      attach.setAttribute("aria-label", parked ? "Resume session" : "Attach terminal");
    }
  }
  if (updateParkedPicker) updateParkedPicker(parked && !store.switching && !parkedLaunch ? session.id : null);
  $("manage").hidden = !store.online || !session;
  if (phoneClient) {
    const { changes, review } = phoneGitActions(session);
    const busy = phoneRequest?.navigation === phoneNavigation;
    $("phone-git-actions").hidden = !session;
    $("detail-review-hint").hidden = !session || canAttach(view);
    if (phoneTag) updateDetailLinks(store.online && !store.switching ? session : null);
    $("phone-detail-edits").hidden = !session || !store.online;
    $("phone-detail-lifecycle").hidden = !session || !store.online;
    $("detail-folder").lastElementChild.textContent = session?.folder || "None";
    $("detail-pin").textContent = session?.pinned ? "Unpin" : "Pin to Top";
    $("detail-protect").textContent = session?.protected ? "Unprotect" : "Protect from Deletion";
    $("detail-delete").disabled = !!session?.protected;
    updateDetailStatus(session, view);
    $("detail-archive").textContent = session?.archived ? "Unarchive" : "Archive";
    $("detail-park").disabled = !session || view?.state === "parked";
    $("phone-changes").disabled = !changes || busy;
    $("pane-changes").disabled = !changes || busy;
    $("phone-review").disabled = !review || busy;
  }
  const hint = session && createHints.get(session.id);
  $("create-hint").hidden = !hint;
  $("create-hint-text").textContent = hint || "";
  // Projects are added on the computer; the phone's + stays off until one exists.
  $("new").disabled = !store.online || noPhoneProjects();
}
function noPhoneProjects() {
  return phoneClient && !!phoneProjects && Object.keys(phoneProjects).length === 0;
}

function draw() {
  const connection = $("phone-connection");
  if (connection) {
    const state = store.online && !store.snapshot.err ? "Connected" : watchDisconnects || store.online ? "Connection issue" : "Connecting";
    const healthy = state === "Connected";
    const aside = connection.closest("aside");
    if (connection.getAttribute("aria-label") !== state) {
      // Connecting shows a spinner; its name stays in aria-label.
      connection.textContent = state === "Connecting" ? "" : "⚠ Connection issue";
      connection.classList.toggle("connecting", state === "Connecting");
      // Connecting is said once, by the pill; a connection issue opens the status for its details.
      aside.classList.toggle("show-status", state === "Connection issue");
    }
    if (healthy && document.activeElement === connection) $("computer").focus();
    connection.hidden = healthy;
    connection.setAttribute("aria-label", state);
    connection.setAttribute("aria-expanded", String(aside.classList.contains("show-status")));
  }
  updateCoreSettings?.(store.online && !store.switching);
  updateDesktopConnection?.(store.online && !store.switching);
  details();
  const query = $("search").value.trim().toLowerCase();
  const projects = new Map();
  for (const s of store.snapshot.sessions || []) {
    if (!matchesFilter(s, query, $("archived").checked)) continue;
    if (!projects.has(s.project)) projects.set(s.project, []);
    const view = store.snapshot.views[s.id];
    const badges = sessionBadges(s, view, supportsLenses, phoneClient);
    if (supportsLenses && s.archived && query) badges.push({text:"▤", title:"Archived"});
    projects.get(s.project).push({
      id: s.id, name: s.name, state: supportsLenses ? knownState(view?.state) : view?.state || "unknown",
      stateHelp: stateLabel(view), showDetails: phoneClient && canAttach(view),
      pinned: Boolean(s.pinned), archived: Boolean(s.archived), subgroup: s.folder || "",
      badges,
      plain: phoneClient && phoneProjects?.[s.project]?.kind === "plain",
    });
  }
  lens.disabled = !supportsLenses || !store.snapshot.folder_rows?.length;
  lens.checked = !lens.disabled && store.folderFirst;
  folderProjects.disabled = phoneClient && !lens.checked;
  organization?.update?.();
  if (sessionEdit) sessionEdit.update();
  const emptyFolders = lens.checked && !query ? folds.emptyFolders(store.snapshot.sessions || []) : [];
  const orderedProjects = supportsLenses && !lens.checked ? projectGroupsInOrder(projects, folds.config) : projects;
  const layout = sessionGroups(orderedProjects, supportsLenses && store.snapshot.rows, lens.checked && store.snapshot.folder_rows, emptyFolders, folderProjects.checked);
  const groups = folds.prepare(layout, lens.checked, supportsLenses && !query);
  updateListState({ online: store.online, failed: watchDisconnects > 0, sessionCount: store.snapshot.sessions?.length || 0,
    hasRows: projects.size > 0, query, archived: $("archived").checked });
  const signature = JSON.stringify([store.selected, groups, lens.checked, projectEmoji, store.online, folds.pending, !!query]);
  if (signature === listSignature) {
    macBatch?.refresh();
    phoneBatch?.refresh();
    updateSessionCommands?.();
    if (macDesktop) refreshMacMenu();
    refreshPhoneRowMenu?.();
    return;
  }
  listSignature = signature;
  if (macDesktop) updateSidebarSteps(groups);
  const phoneGroups = phoneListToolbar && groups.length ? document.createElement("div") : null;
  if (phoneGroups) {
    phoneGroups.className = "phone-list-groups";
    phoneGroups.classList.toggle("folder-first", lens.checked);
  }
  const items = phoneGroups || document.createDocumentFragment();
  for (const { name: groupName, sessions, kind, folded, subkind, subgroups } of groups) {
    const heading = document.createElement("h2");
    heading.textContent = groupName;
    if (supportsLenses && kind === "project") {
      heading.draggable = macDesktop && store.online;
      heading.dataset.dragProject = groupName;
    }
    if (kind === "project") addProjectEmoji(heading, groupName);
    if (supportsLenses) folds.disclosure(heading, kind, groupName, "", folded, sessions.length, !store.online || !!query);
    const header = folderHeader(heading, kind, groupName, "");
    if (phoneClient && store.online && kind === "project") header.append(organization.reorderHandle(groupName));
    items.append(header);
    if (folded) continue;
    let previousSubgroup = "";
    let container = items;
    for (const { id, name, state, stateHelp, showDetails, pinned, subgroup, badges } of sessions) {
      // Keep separate runs separate: gathering all members would move rows.
      if (subgroup !== previousSubgroup) {
        previousSubgroup = subgroup;
        container = items;
        if (subgroup) {
          container = document.createElement("div");
          container.className = "session-folder";
          if (kind === "folder") container.classList.add("in-folder");
          container.setAttribute("role", "group");
          container.setAttribute("aria-label", subgroup);
          const title = document.createElement("h3");
          title.textContent = subgroup;
          if (lens.checked) addProjectEmoji(title, subgroup);
          if (supportsLenses) folds.disclosure(title, subkind, subgroup, groupName, subgroups[subgroup].folded,
            subgroups[subgroup].count, !store.online || !!query);
          container.append(folderHeader(title, subkind, subgroup, groupName));
          items.append(container);
        }
      }
      if (subgroups[subgroup]?.folded) continue;
      // A linked Mac row has separate, keyboard-operable controls for its
      // name and links. Its background still selects and drags as before.
      const linked = macDesktop && badges.some(badge => badge.url);
      const row = document.createElement(linked ? "div" : "button");
      if (linked) row.tabIndex = -1;
      row.className = "row";
      // Rows under a folder indent one column, so their icons sit under the folder's name.
      if (kind === "folder" || (subgroup && subkind === "folder")) row.classList.add("in-folder");
      if (supportsLenses && store.online) {
        row.draggable = true;
        row.dataset.sessionId = id;
      }
      row.setAttribute("aria-current", String(id === store.selected));
      row.setAttribute("aria-label", `${name}: ${state}${pinned ? ", pinned" : ""}`);
      const dot = supportsLenses ? stateIcon(state, stateHelp) : document.createElement("span");
      if (!supportsLenses) dot.className = `dot ${state}`;
      const label = document.createElement(linked ? "button" : "span");
      label.className = "name";
      label.textContent = name;
      row.append(dot, label);
      if (pinned) {
        const pin = document.createElement("span");
        pin.className = "row-pin";
        pin.title = "Pinned";
        row.append(pin);
      }
      if (macDesktop && store.online) {
        row.setAttribute("aria-haspopup", "menu");
        row.setAttribute("aria-keyshortcuts", "Shift+F10 ContextMenu");
      }
      if (refreshPhoneRowMenu && store.online) row.setAttribute("aria-keyshortcuts", "Shift+F10 ContextMenu");
      row.onclick = event => {
        if (macDesktop && (event.metaKey || event.shiftKey) && store.online) return macBatch.pick(id, event.shiftKey);
        // A phone row is a direct request for its terminal when the session is live.
        if (!(macDesktop && event.ctrlKey)) selectSession(id, { explicit: phoneClient });
      };
      // Swift's DoubleClickCatcher: attach a live session, or start a parked one.
      if (macDesktop) row.ondblclick = event => {
        if (event.metaKey || event.shiftKey || event.ctrlKey || macBatch.active || !store.online) return;
        selectSession(id);
        if (store.selected === id && !store.pane && !parkedLaunch) $("attach").click();
      };
      if (badges.length) row.setAttribute("aria-description", badges.map(badge => badge.label || badge.title).join(", "));
      if (linked) {
        for (const attr of ["aria-label", "aria-current", "aria-description", "aria-haspopup", "aria-keyshortcuts"]) {
          if (row.hasAttribute(attr)) label.setAttribute(attr, row.getAttribute(attr));
        }
        row.onkeydown = event => {
          if (event.target === row && ["Enter", " "].includes(event.key)) {
            event.preventDefault();
            row.click();
          }
        };
      }
      for (const badge of badges) row.append(drawBadge(badge, openRowTag));
      if (phoneClient && store.online) {
        const group = document.createElement("div");
        group.className = "session-with-details";
        group.append(row);
        if (showDetails) {
          const detailsButton = document.createElement("button");
          detailsButton.className = "row-details";
          detailsButton.textContent = "Details";
          detailsButton.setAttribute("aria-label", `Details for ${name}`);
          detailsButton.onclick = () => selectSession(id, { detailsOnly: true });
          group.append(detailsButton);
        }
        if (refreshPhoneRowMenu) {
          const more = document.createElement("button");
          more.type = "button";
          more.className = "phone-row-more";
          more.textContent = "⋯";
          more.setAttribute("aria-label", `Actions for ${name}`);
          more.setAttribute("aria-haspopup", "menu");
          more.setAttribute("aria-expanded", "false");
          group.append(more);
        }
        group.append(organization.reorderHandle(name));
        container.append(group);
      } else {
        container.append(row);
      }
    }
  }
  const focusedHeader = document.activeElement?.dataset.foldKey;
  $("sessions").replaceChildren(items);
  macBatch?.refresh();
  phoneBatch?.refresh();
  updateSessionCommands?.();
  if (macDesktop) refreshMacMenu();
  refreshPhoneRowMenu?.();
  if (focusedHeader) {
    const match = [...$("sessions").querySelectorAll(".list-disclosure")].find(el => el.dataset.foldKey === focusedHeader);
    match?.focus({ preventScroll: true });
  }
}

async function watch() {
  const snapshots = new Channel();
  let answered = false;
  let nextConfigRefresh = 0;
  let readingConfig;
  let watching = true;
  refreshListConfig = async function refreshProjectConfig(force = false) {
    if (!supportsLenses || (!force && (!store.snapshot.sessions?.length || Date.now() < nextConfigRefresh))) return;
    if (readingConfig) {
      if (!force) return;
      await readingConfig.catch(() => {});
    }
    if (!watching) return;
    readingConfig = sessionAction("Config");
    try {
      const config = await readingConfig;
      if (!watching || !config?.cfg) return;
      folds.setConfig(config.cfg);
      readThemes().then(themes => { if (watching) applyPalette(themes, config.cfg.theme); });
      const emoji = Object.assign(Object.create(null), config.project_emoji);
      for (const [project, options] of Object.entries(config.cfg.projects || {})) {
        if (options?.emoji) emoji[project] = options.emoji;
      }
      projectEmoji = emoji;
      if (phoneClient) phoneProjects = config.cfg.projects;
      else updateWaitingMenuEmoji();
      draw();
    } catch { /* Older or unavailable cores can still show the plain headings. */ }
    finally {
      readingConfig = undefined;
      nextConfigRefresh = Date.now() + 30000;
    }
  };
  let browserSessions;
  snapshots.onmessage = next => {
    answered = true;
    if (next.err && !next.sessions?.length) {
      updateReleaseNotes?.(null);
      if (terminalColors) terminalColors.disconnect();
      phoneNavigation++;
      store.online = false;
      updateUsage?.(null);
      watchDisconnects++;
      $("status").textContent = `${computerLabel(store.activeComputer)} · Could not load sessions: ${next.err}`;
      draw();
      return;
    }
    if (!store.online && terminalColors) terminalColors.reconnect();
    store.online = true;
    store.snapshot = next;
    if (phoneClient && store.host && !next.err) {
      const sessions = (next.sessions || []).map(s => s.id);
      const signature = JSON.stringify(sessions);
      if (signature !== browserSessions) {
        browserSessions = signature;
        invoke("sweep_phone_browsers", { host: store.host, sessions }).catch(() => { browserSessions = undefined; });
      }
    }
    updateReleaseNotes?.(next);
    updateUsage?.(next);
    if (supportsLenses) folds.watch(next);
    if (macDesktop) next.sessions?.forEach(mergeRightAvailable);
    refreshListConfig();
    for (const id of manualAttach) {
      if (!next.views[id] || next.views[id].state === "parked") manualAttach.delete(id);
    }
    for (const [id, retained] of panes) {
      if (retained.awaitingLive && next.views[id]?.state === "parked") continue;
      retained.awaitingLive = false;
      if (!next.views[id] || next.views[id].state === "parked") release(id, retained);
    }
    showSessionCount();
    focusCreatedSession();
    draw();
    phoneNotices?.resolve();
  };
  try {
    await invoke("watch", { host: store.host, snapshots });
  } catch (error) {
    watching = false;
    updateReleaseNotes?.(null);
    if (terminalColors) terminalColors.disconnect();
    themeCatalogue = undefined;
    phoneNavigation++;
    store.online = false;
    updateUsage?.(null);
    watchDisconnects++;
    const hint = phoneClient && iphoneConnectionHint(error, computerName(store.activeComputer), answered);
    $("status").textContent = hint || `${computerLabel(store.activeComputer)} disconnected · ${error}`;
    draw();
    watchRetry = setTimeout(() => { watchRetry = 0; watch(); }, 2000);
  }
}

// Coming back to the foreground, the Watch socket may be dead without knowing
// it yet. refresh_watch ends a dead one, so the retry above reconnects.
document.addEventListener("visibilitychange", () => {
  if (document.hidden || store.switching) return;
  invoke("refresh_watch", {host: store.host}).catch(error => {
    if (watchRetry && String(error).includes("No active session list")) {
      clearTimeout(watchRetry);
      watchRetry = 0;
      watch();
    }
  });
});

function showSessionCount() {
  const computer = document.createElement("span");
  computer.textContent = `${computerLabel(store.activeComputer)} · `;
  if (!store.snapshot.err) computer.className = "connection-host";
  $("status").replaceChildren(computer, `${(store.snapshot.sessions || []).length} sessions`);
  if (store.snapshot.err) $("status").append(` · ${store.snapshot.err}`);
}

function closePane() {
  if (store.pane) release(store.selected, store.pane, false);
}

function detachPane(id = store.selected) {
  const retained = panes.get(id);
  if (!retained) return;
  manualAttach.add(id);
  manualDetach.add(id);
  release(id, retained, false);
}

function release(id, retained, streamEnded = true) {
  let buriedLevel = false;
  if (retained === store.pane && store.showingPaneDetails) {
    // The stream ended under Details. A dead pane then leaves for the list
    // below, dropping this history level with the terminal's.
    store.showingPaneDetails = false;
    resetPaneBackButton();
    buriedLevel = history.state?.paneDetails === retained.instance;
  }
  panes.delete(id);
  const { instance, dispose } = retained;
  dispose();
  invoke("detach", { instance }).catch(console.error);
  if (retained !== store.pane) return;
  store.pane = null;
  $("terminal").hidden = true;
  $("placeholder").hidden = false;
  $("detach").hidden = true;
  $("pane-changes").hidden = true;
  if (phoneClient) {
    details();
    // The far end going away ends the terminal screen, as it does in the
    // native app: tmux exited, the session was killed or the core went down.
    if (streamEnded && document.body.classList.contains("selected")) {
      if (history.state?.phoneSession) history.go(buriedLevel ? -2 : -1);
      else returnToList();
    }
  } else updateInspector();
}

function openPane(explicit = false, justLaunched = false) {
  phoneNavigation++;
  if (store.switching) return;
  closePane();
  $("pane-error").textContent = "";
  // getRandomValues is available even on WKWebView versions that do not
  // expose secure-context randomUUID() on a custom application URL scheme.
  const instance = Array.from(crypto.getRandomValues(new Uint32Array(4))).join("-");
  $("placeholder").hidden = true;
  if (phoneClient) detailStatusKey = null;
  $("terminal").hidden = false;
  updateInspector();
  $("detach").hidden = false;
  $("pane-changes").hidden = !phoneClient;
  const bytes = new Channel();
  const reconnected = new Channel();
  const streamNotice = new Channel();
  streamNotice.onmessage = message => { if (store.pane?.instance === instance) showNotice(message); };
  let streamGeneration = 0;
  reconnected.onmessage = generation => { streamGeneration = generation; };
  const id = store.selected;
  manualAttach.delete(id);
  const surface = document.createElement("div");
  surface.className = "terminal-surface";
  if (nativePhone) surface.classList.add("native-phone-terminal");
  $("terminal").append(surface);
  const current = () => panes.get(id)?.instance === instance;
  let visibilityEpoch = 0;
  const visible = () => current() && store.pane?.instance === instance && store.selected === id && !store.switching &&
    !store.showingPaneDetails && !document.querySelector("dialog[open]");
  const foreground = () => visible() && store.online;
  function capturePane() {
    const epoch = visibilityEpoch, generation = streamGeneration, disconnects = watchDisconnects, originalHost = store.host;
    return () => foreground() && originalHost === store.host && epoch === visibilityEpoch &&
      generation === streamGeneration && disconnects === watchDisconnects;
  }
  const phoneGhostty = phoneGhosttyBridge && phoneUsesGhostty() ? phoneGhosttyBridge : null;
  const native = $("renderer").value === "native" || !!phoneGhostty;
  const begin = (cols, rows) => !store.switching && invoke("attach", { request: {host: store.host, id, instance, cols, rows, native, explicit}, bytes, reconnected, streamNotice })
    .catch(error => {
      if (store.pane?.instance !== instance) return;
      $("pane-error").textContent = String(error);
      if (phoneClient) showNotice(String(error)); // The screen closes next; keep the reason.
    })
    .finally(() => {
      if (!current()) return;
      if (macDesktop && !store.host) manualAttach.add(id);
      release(id, panes.get(id));
    });
  // Serialize input and resize IPC calls so a paste cannot overtake a keystroke.
  let pending = Promise.resolve();
  const send = (method, args, stillCurrent) => {
    // A delayed IPC call can outlive both the outage and the next Watch tick.
    const remoteKeys = store.host && method === "keys";
    const watchAtInput = watchDisconnects;
    if (method === "keys") args.generation = streamGeneration;
    if (remoteKeys && !store.online) return;
    pending = pending.then(() => {
      if (current() && (!stillCurrent || stillCurrent()) && (!remoteKeys || watchAtInput === watchDisconnects)) {
        return invoke(method, { instance, ...args });
      }
    }).catch(console.error);
    return pending;
  };
  function selectMacWindow(delta) {
    if (foreground() && canAttach(store.snapshot.views[id])) {
      sessionAction("SelectWindow", {id, delta}).catch(error => showNotice(String(error)));
    }
  }
  const readMacLink = macDesktop && macTerminalFileReader({
    capture: capturePane, read: path => sessionAction("ReadFile", { id, path }),
    preview: (path, reply) => openTerminalFile(id, path, reply),
    openCopy: (name, data) => invoke("open_mac_terminal_binary", { host: store.host, instance, name, data }),
    reveal: !store.host && (path => invoke("reveal_mac_terminal_file", { instance, id, path })),
    notice: showNotice,
  });
  const phoneLink = iosClient && {
    read: path => sessionAction("ReadFile", { id, path }),
    present: destination => destination.web && isDevServer(destination.web.url)
      ? invoke("phone_browser", { instance, url: destination.web.url })
      : invoke("phone_terminal_link", { destination, mergeRight: mergeRightLinks() }), notice: showNotice,
  };
  if (phoneGhostty) {
    let latestLink = 0;
    store.pane = openPhoneGhostty(phoneGhostty, {
      instance, surface, visible, send, begin, fontSize: savedPhoneTerminalSize(),
      colors: terminalColors,
      getAgent: () => store.snapshot.sessions?.find(session => session.id === id)?.agent || "claude",
      activateLink: text => {
        const request = ++latestLink;
        const current = capturePane();
        return activatePhoneTerminalLink(text, { ...phoneLink, current: () => request === latestLink && current() });
      },
      fileOptions: { capturePane, save: payload => sessionAction("SaveFile", payload),
        trigger: $("pane-attach-files"), notice: showNotice },
    });
    store.pane.rendererLabel = "Ghostty";
    panes.set(id, store.pane);
    store.pane.awaitingLive = justLaunched && store.snapshot.views[id]?.state === "parked";
    updateInspector();
    store.pane.open();
    return;
  }
  if (native) {
    surface.classList.add("native-mac-terminal");
    const handler = window.webkit.messageHandlers.moomuxGhostty;
    let modalBlocked = false;
    function syncModal() {
      const blocked = !!document.querySelector("dialog:modal");
      if (modalBlocked === blocked) return;
      modalBlocked = blocked;
      handler.postMessage({ op: "modal", instance, blocked });
    }
    const place = op => {
      const rect = surface.getBoundingClientRect();
      if (rect.width && rect.height) handler.postMessage({
        op, instance, remote: !!store.host, ...rect.toJSON(), viewportWidth: innerWidth, viewportHeight: innerHeight,
      });
    };
    const observer = new ResizeObserver(() => place("layout"));
    let attached = false;
    const input = ({detail}) => {
      if (detail.instance !== instance) return;
      if (typeof detail.data.terminalLink === "string") {
        if (readMacLink && attached && foreground()) activateMacTerminalLink(detail.data.terminalLink, readMacLink);
        return;
      }
      if (detail.data.toggleInfo === true) {
        if (foreground()) $("terminal-info").click();
        return;
      }
      const { keys, cols, rows } = detail.data;
      const delta = detail.data.windowDelta;
      if (delta === 1 || delta === -1) {
        if (attached) selectMacWindow(delta);
        return;
      }
      if (cols > 0 && rows > 0) {
        if (attached) send("resize", {cols, rows});
        else { attached = true; begin(cols, rows); }
      } else if (keys && attached) send("keys", {data: keys});
    };
    let currentDrop;
    store.pane = { instance, renderer: "native", rendererLabel: "Ghostty", syncModal, async drop(op, name, base64, epoch) {
      if (op === "begin") currentDrop = capturePane();
      if (!store.host || !currentDrop?.()) return false;
      if (op === "error") showNotice(name);
      if (op === "file") {
        const same = currentDrop;
        try {
          const file = new File([Uint8Array.from(atob(base64), ch => ch.charCodeAt(0))], name);
          await uploadDroppedFile(file, same, payload => sessionAction("SaveFile", payload),
            text => handler.postMessage({op:"paste", instance, text, epoch}));
        } catch (error) { if (same()) showNotice(`${name}: ${error}`); }
      }
      return currentDrop();
    }, showNotice(message) {
      handler.postMessage({op: "notice", instance, message});
    }, setOcclusions(rects) {
      handler.postMessage({ op: "occlusion", instance, rects, viewportWidth: innerWidth, viewportHeight: innerHeight });
    }, hide(hidden, { switchingSession = false } = {}) {
      syncModal();
      if (hidden) visibilityEpoch++;
      // Modal presentation has its own visibility state. Only switching
      // sessions hides a retained native pane beyond the life of a dialog.
      if (hidden && !switchingSession) return;
      if (!hidden) place("layout");
      handler.postMessage({op: hidden ? "hide" : "show", instance});
    }, dispose() {
      observer.disconnect();
      surface.remove();
      window.removeEventListener("ghostty-input", input);
      handler.postMessage({op: "close", instance});
    }};
    panes.set(id, store.pane);
    store.pane.awaitingLive = justLaunched && store.snapshot.views[id]?.state === "parked";
    if (desktop && revealHints.delete(id)) infoInstance = instance;
    updateInspector();
    window.addEventListener("ghostty-input", input);
    place("open");
    syncModal();
    observer.observe(surface);
    return;
  }
  const macFontSize = 13.29;
  const terminal = new Terminal({
    // Menlo for text; the bundled symbols font fills in Nerd Font icons.
    fontFamily: "Menlo, \"Symbols Nerd Font Mono\", monospace",
    // Match Ghostty's 8 pt cell advance for 13 pt Menlo with xterm's fractional font metrics.
    fontSize: phoneClient ? phoneTerminalFont(savedPhoneTerminalSize()) : macDesktop ? macFontSize : 13,
    // WKWebView measures taller Menlo glyphs than the browser preview.
    // Both multipliers target the Swift phone pane's 22-point default row.
    lineHeight: nativePhone ? 1.23 : phoneClient ? 1.38 : 1,
    screenReaderMode: terminalReader.checked,
    allowProposedApi: true, // terminal.unicode, for the Unicode 11 widths below.
    // Answer size queries (CSI 14t/16t/18t): tmux needs the cell size in pixels
    // before it will send a Sixel image to this client. Read-only reports.
    windowOptions: { getWinSizePixels: true, getCellSizePixels: true, getWinSizeChars: true },
    theme: desktop
      ? { background: "#282c34", foreground: "#fff", green: "#b4bd68" }
      : { background: "#181a1d" },
  });
  if (readMacLink) installMacTerminalLinks(terminal, readMacLink);
  const fit = new FitAddon();
  terminal.loadAddon(fit);
  terminal.open(surface);
  // Inline images (Sixel and iTerm2 IIP). Inside tmux they need `allow-passthrough on`.
  // Each retained pane keeps its own images; 16 MB each (default 128) keeps phones within memory.
  terminal.loadAddon(new ImageAddon({ storageLimit: 16 }));
  // Emoji and symbol widths as tmux counts them, so the cursor stays in the right cell.
  terminal.loadAddon(new Unicode11Addon());
  terminal.unicode.activeVersion = "11";
  // OSC 52 copies (tmux set-clipboard, vim) reach the system clipboard. Reads are
  // refused, so a program on the other computer cannot see what the user copied.
  // The constructor is (base64, provider), whatever 0.1.0's typings say.
  terminal.loadAddon(new ClipboardAddon(undefined, {
    readText: () => "",
    // WebKit, WebKitGTK and Android WebView refuse a clipboard write without a user
    // gesture, so every app writes natively (Android through MainActivity's bridge).
    // Only the clipboard target ("c", or tmux's empty one) is written. An empty payload
    // (a clear, or base64 the addon could not decode) is ignored, so a remote program
    // cannot wipe the clipboard. Only the pane on screen may copy, and every copy shows
    // its size, start and end, so a command planted in output is seen before a paste.
    writeText(selection, text) {
      if (!text || !(selection === "" || selection.includes("c"))) return;
      if (!current() || store.pane?.instance !== instance || surface.inert) return;
      const android = window.moomuxAndroidClipboard;
      const write = android ? Promise.resolve(android.postMessage(text))
        : invoke("write_clipboard", { text }).catch(() => navigator.clipboard.writeText(text));
      return write.then(() => showNotice(copyNotice(text)), () => {});
    },
  }));
  // GPU rendering is the default (localStorage xtermWebgl = "false" opts out). Browser
  // tests read the DOM rows, so automation skips it unless a test asks.
  // On context loss (sleep, GPU reset) xterm falls back to the DOM renderer.
  // `webgl` stays set only while the GPU renderer is live; Details shows which one draws.
  // WebKit keeps only about 16 live WebGL contexts, so a pane retained behind another
  // session gives its context back and makes a new one when shown again.
  let webgl = null;
  const wantsWebgl = window.moomuxTestWebgl || (!navigator.webdriver && localStorage.getItem("xtermWebgl") !== "false");
  const dropWebgl = () => { webgl?.dispose(); webgl = null; };
  const startWebgl = () => {
    if (!wantsWebgl || webgl) return;
    try {
      const addon = new WebglAddon();
      addon.onContextLoss(() => { if (webgl === addon) dropWebgl(); details(); });
      terminal.loadAddon(addon);
      webgl = addon;
    } catch { /* No WebGL here: keep the DOM renderer. */ }
  };
  startWebgl();
  // A stale glyph cache (WebGL texture atlas) draws garbled letters. Rebuild it whenever
  // what it was built for may have changed: fonts loaded (canvas text never asks the page
  // for the icon font, so load it explicitly), a new pixel density (moving between
  // displays), or the app coming back from the background or sleep (visibilitychange).
  const glyphEvents = new AbortController();
  const signal = glyphEvents.signal;
  // Only the GPU renderer has an atlas. A hidden pane rebuilds when it is next shown.
  let staleGlyphs = false;
  const refreshGlyphs = () => {
    if (signal.aborted || !webgl) return;
    if (surface.inert) { staleGlyphs = true; return; }
    staleGlyphs = false;
    terminal.clearTextureAtlas();
    terminal.refresh(0, terminal.rows - 1);
  };
  document.fonts?.load("13px \"Symbols Nerd Font Mono\"", "\ue0a0").then(refreshGlyphs, () => {});
  // Only fonts this terminal draws with: its own family or the icon font.
  document.fonts?.addEventListener("loadingdone", event => {
    const families = `${terminal.options.fontFamily},"Symbols Nerd Font Mono"`;
    if (event.fontfaces?.some(face => families.includes(face.family.replace(/^"|"$/g, "")))) refreshGlyphs();
  }, { signal });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refreshGlyphs(); }, { signal });
  const watchDensity = () => matchMedia(`(resolution: ${devicePixelRatio}dppx)`)
    .addEventListener("change", () => { refreshGlyphs(); watchDensity(); }, { once: true, signal });
  watchDensity();
  if (macDesktop) terminal.textarea.setAttribute("aria-description", $("manage").title);
  const disposeMacSwipe = macDesktop && installMacXtermSwipe(terminal, instance, foreground, selectMacWindow);
  if (macDesktop) installMacTerminalDrop(surface, {
    remote: !!store.host, openCode: store.snapshot.sessions?.find(session => session.id === id)?.agent === "opencode",
    capture: capturePane, focus: () => terminal.focus(), paste: text => terminal.paste(text),
    save: payload => sessionAction("SaveFile", payload), notice: showNotice,
  });
  const cancelLinks = iosClient && installPhoneTerminalLinks(terminal, {
    ...phoneLink,
    current: () => current() && store.pane?.instance === instance && store.online && !store.switching && !surface.inert,
  });
  // Observe before pinch takes ownership of a second finger.
  const disposeSwipe = iosClient && installPhoneWindowSwipe(surface, terminal, capturePane, cancelLinks,
    delta => {
      if (store.snapshot.sessions?.some(s => s.id === id) && canAttach(store.snapshot.views[id])) {
        sessionAction("SelectWindow", { id, delta }).catch(() => {});
      }
    }, () => {
      if (history.state?.phoneSession === id && history.state.host === store.host) $("back").click();
    });
  const disposeSize = phoneClient && installPhoneTerminalSize(terminal, fit, surface);
  const disposeScroll = phoneClient && installPhoneTerminalScroll(surface, terminal);
  const phoneSelection = iosClient && installPhoneSelection(surface, terminal, capturePane, cancelLinks, showNotice);
  const androidKeys = android && installAndroidInput(terminal, surface);
  // xterm.js sends a plain Return for Shift+Return. Send Esc Return, the newline
  // that Claude Code and Codex read, as their terminal setup does for VS Code.
  terminal.attachCustomKeyEventHandler(event => {
    if (event.key === "Enter" && event.shiftKey && !event.altKey && !event.ctrlKey && !event.metaKey) {
      if (event.type === "keydown") terminal.input("\x1b\r", true);
      return false;
    }
    return androidKeys ? androidKeys(event) : true;
  });
  const keybar = installKeybar(terminal, ios || android
    ? () => store.snapshot.sessions?.find(session => session.id === id)?.agent || "claude"
    : null, phoneClient ? {
      capturePane() {
        const generation = streamGeneration, disconnects = watchDisconnects, originalHost = store.host;
        return () => current() && store.pane?.instance === instance && originalHost === store.host && store.online && !store.switching &&
          generation === streamGeneration && disconnects === watchDisconnects;
      },
      save: payload => sessionAction("SaveFile", payload),
    } : null);
  fit.fit();
  bytes.onmessage = buffer => {
    if (current()) terminal.write(new Uint8Array(buffer));
  };
  const observer = new ResizeObserver(() => { if (!surface.inert && surface.clientWidth) fit.fit(); });
  store.pane = { instance, renderer: "web", get rendererLabel() { return `xterm.js (${webgl ? "WebGL" : "DOM"})`; },
    pickFiles: keybar.pickFiles, keyboardDismissed: keybar.keyboardDismissed, zoom(command) {
    if (!macDesktop || !visible()) return;
    const size = command === "zoom-reset" ? macFontSize :
      terminal.options.fontSize + (command === "zoom-in" ? 1 : -1);
    terminal.options.fontSize = Math.max(8.29, Math.min(40.29, size));
    fit.fit();
  }, restoreBrowserFocus() {
    if (!visible() || surface.inert) return;
    // Native presentation can leave the textarea selected in the DOM even
    // though UIKit has dropped its first responder and software keyboard.
    if (document.activeElement === terminal.textarea) terminal.blur();
    terminal.focus();
  }, setScreenReader(enabled) {
    terminal.options.screenReaderMode = enabled;
  }, hide(hidden, { switchingSession = false } = {}) {
    if (!hidden && store.showingPaneDetails) return;
    if (hidden && switchingSession) dropWebgl();
    if (!hidden) startWebgl();
    if (hidden) visibilityEpoch++;
    if (hidden && cancelLinks) cancelLinks();
    if (hidden && phoneSelection) phoneSelection.reset();
    keybar.hide(hidden);
    surface.inert = hidden;
    surface.style.visibility = hidden ? "hidden" : "";
    if (!hidden) { if (staleGlyphs) refreshGlyphs(); fit.fit(); terminal.focus(); }
  }, dispose() { if (terminalColors) terminalColors.detach(terminal); if (disposeSwipe) disposeSwipe(); if (disposeMacSwipe) disposeMacSwipe(); if (disposeSize) disposeSize(); if (disposeScroll) disposeScroll(); if (phoneSelection) phoneSelection.dispose(); keybar.dispose(); glyphEvents.abort(); observer.disconnect(); terminal.dispose(); surface.remove(); } };
  panes.set(id, store.pane);
  store.pane.awaitingLive = justLaunched && store.snapshot.views[id]?.state === "parked";
  if (desktop && revealHints.delete(id)) infoInstance = instance;
  updateInspector();
  begin(terminal.cols, terminal.rows);
  if (terminalColors) terminalColors.attach(terminal);
  terminal.onData(text => send("keys", { data: Array.from(new TextEncoder().encode(text)) }));
  terminal.onResize(size => send("resize", size));
  observer.observe(surface);
  terminal.focus();
}

if (macDesktop) window.moomuxGhosttyDrop = (instance, op, name, base64, epoch) =>
  store.pane?.instance === instance && store.pane.drop ? store.pane.drop(op, name, base64, epoch) : false;

async function launchParked(agent) {
  const id = store.selected, navigation = phoneNavigation;
  if (!updateParkedPicker || parkedLaunch || store.pane || !store.online || store.switching || store.snapshot.views[id]?.state !== "parked") return;
  parkedLaunch = id;
  const current = () => store.selected === id && phoneNavigation === navigation && store.online && !store.switching &&
    !store.pane && !document.querySelector("dialog[open]") && store.snapshot.sessions.some(session => session.id === id);
  $("pane-error").textContent = "";
  details();
  try {
    const reply = await sessionAction(agent ? "StartFresh" : "EnsureTmux", agent ? {id, agent} : {id});
    if (!current()) return;
    if (reply?.hint) { createHints.set(id, reply.hint); revealHints.add(id); }
    else createHints.delete(id);
    openPane(true, true);
  } catch (error) {
    if (current()) $("pane-error").textContent = agent && String(error).includes('unknown method "StartFresh"')
      ? "This core is too old to start a fresh conversation. Upgrade moomux on the selected computer." : String(error);
  } finally {
    parkedLaunch = null;
    details();
  }
}
$("attach").onclick = () => store.showingPaneDetails ? $("back").click() :
  updateParkedPicker && store.snapshot.views[store.selected]?.state === "parked" ? launchParked() : openPane(true);
const renderer = $("renderer");
const supportsGhostty = macDesktop && !!window.webkit?.messageHandlers?.moomuxGhostty;
if (supportsGhostty) {
  const dialogs = new MutationObserver(() => store.pane?.syncModal?.());
  dialogs.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["open"] });
}
// xterm.js by default; Ghostty when chosen in Settings.
renderer.value = supportsGhostty && localStorage.getItem("macTerminalRenderer") === "native" ? "native" : "web";
renderer.disabled = !supportsGhostty;
$("settings-renderer").textContent = supportsGhostty
  ? "Changes apply the next time you attach. The current terminal stays connected."
  : "This build includes xterm.js only.";
renderer.onchange = () => localStorage.setItem("macTerminalRenderer", renderer.value);
$("detach").onclick = () => detachPane();
$("search").oninput = draw;
function focusSearch() {
  if (desktop) desktopToolbar.showSidebar();
  if (!$("search").getClientRects().length) document.body.classList.remove("selected");
  $("search").focus();
}
if (desktop) {
  const search = $("search");
  search.setAttribute("aria-keyshortcuts", macDesktop ? "Meta+F" : "Control+F");
  document.addEventListener("keydown", event => {
    const findModifier = macDesktop ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey;
    if (window.webkit?.messageHandlers?.moomuxSessionMenu ||
        event.key.toLowerCase() !== "f" || !findModifier || event.altKey || event.shiftKey ||
        event.defaultPrevented || event.isComposing || (!sessionShortcutAllowed() && document.activeElement !== search) ||
        document.querySelector("dialog[open]")) return;
    if (!macDesktop && document.activeElement.closest("#terminal .xterm")) return;
    event.preventDefault();
    event.stopPropagation();
    focusSearch();
  }, { capture: true });
}
$("archived").onchange = draw;
function returnToList() {
  phoneNavigation++;
  closePane();
  const returning = document.body.classList.contains("selected");
  document.body.classList.remove("selected");
  if (phoneClient && returning) $("sessions").scrollTop = phoneListScroll;
  detailStatusKey = null;
}
let leavingPhonePane = false;
function resetPaneBackButton() {
  $("back").setAttribute("aria-label", store.showingPaneDetails ? "Back to terminal" : "‹ Sessions");
  $("back").title = store.showingPaneDetails ? "Back to terminal" : "Back to sessions";
}
function setPaneDetails(show) {
  store.showingPaneDetails = show;
  $("terminal").hidden = show;
  $("placeholder").hidden = !show;
  $("detach").hidden = show;
  $("pane-changes").hidden = show;
  resetPaneBackButton();
  if (show) $("placeholder").scrollTop = 0;
  store.pane.hide(show);
  details();
}
$("back").onclick = () => {
  if (!phoneClient || !history.state?.phoneSession) return returnToList();
  if (leavingPhonePane) return;
  // Restore keyboard focus inside the user's tap (WKWebView gesture requirement).
  if (store.showingPaneDetails) {
    phoneNavigation++;
    setPaneDetails(false);
  }
  leavingPhonePane = true;
  history.back();
};
if (phoneClient) {
  $("detail-folder").onclick = () => organization.open(store.selected, $("detail-folder"));
  $("detail-rename").onclick = () => sessionEdit.open(store.selected);
  $("detail-tags").onclick = () => sessionEdit.open(store.selected, true);
  window.addEventListener("moomux-browser-done", ({detail}) => {
    if (store.pane?.instance === detail) store.pane.restoreBrowserFocus?.();
  });
  // xterm: iOS raises the keyboard only for a user tap, so let the next tap
  // refocus. Ghostty's native view can take focus back right away.
  window.addEventListener("moomux-preview-done", () =>
    store.pane?.keyboardDismissed ? store.pane.keyboardDismissed() : store.pane?.restoreBrowserFocus?.());
  $("pane-browser").onclick = () => {
    if (!store.pane || !$("manage-sheet").open) return;
    const { instance } = store.pane;
    $("manage-sheet").close();
    invoke("phone_browser", { instance }).catch(error => showNotice(String(error)));
  };
  $("pane-attach-files").onclick = () => {
    if (!store.pane?.pickFiles || !$("manage-sheet").open) return;
    $("manage-sheet").close();
    store.pane.hide(false);
    // Opening the shared input must stay in the user's WebKit tap.
    store.pane.pickFiles();
  };
  $("pane-computer").onclick = () => {
    $("manage-sheet").close();
    chooseComputer($("manage"));
  };
  $("pane-detach").onclick = () => {
    $("manage-sheet").close();
    detachPane();
  };
  $("pane-details").onclick = () => {
    if (!store.pane || !$("manage-sheet").open) return;
    $("manage-sheet").close();
    history.pushState({phoneSession:store.selected, host: store.host, paneDetails:store.pane.instance}, "");
    phoneNavigation++;
    setPaneDetails(true);
  };
  // Reload starts on the list, even when restoring a previous WebKit entry.
  history.scrollRestoration = "manual";
  history.replaceState(null, "");
  window.addEventListener("popstate", ({state}) => {
    leavingPhonePane = false;
    if (document.body.classList.contains("selected") && document.querySelector("dialog[open]")) {
      history.pushState({phoneSession:store.selected, host: store.host, ...(store.showingPaneDetails && {paneDetails:store.pane.instance})}, "");
      return;
    }
    if (store.pane && state?.host === store.host && store.selected === state.phoneSession) {
      phoneNavigation++;
      setPaneDetails(state.paneDetails === store.pane.instance);
      return;
    }
    if (state?.host === store.host && store.snapshot.sessions?.some(s => s.id === state.phoneSession)) {
      // A forward gesture restores details without waking or attaching a pane.
      selectSession(state.phoneSession, { detailsOnly: true, autoAttach: false });
    } else returnToList();
  });
}
function readComputers() {
  let saved;
  try { saved = JSON.parse(localStorage.getItem("computers")); } catch { saved = []; }
  const computers = new Set(Array.isArray(saved) ? saved.map(normalizeHost).filter(Boolean) : []);
  // The previous chooser stored only its active hostname.
  if (store.activeComputer && !computers.has(store.activeComputer)) {
    computers.add(store.activeComputer);
    localStorage.setItem("computers", JSON.stringify([...computers]));
  }
  return computers;
}
const computers = readComputers();
if (phoneListToolbar) {
  const computerTitle = document.createElement("span");
  computerTitle.id = "phone-computer-title";
  $("computer").replaceChildren(computerTitle);
  const aside = $("sessions").closest("aside");
  aside.classList.add("phone-list");
  const header = $("computer").parentElement;
  const menu = document.createElement("button");
  menu.setAttribute("aria-label", "List options");
  const options = document.createElement("div");
  options.id = "phone-list-options";
  options.popover = "auto";
  options.setAttribute("role", "group");
  options.setAttribute("aria-label", "List options");
  options.addEventListener("beforetoggle", event => {
    if (event.newState === "open")
      options.style.setProperty("--phone-list-menu-top", `${menu.getBoundingClientRect().bottom}px`);
  });
  const recent = $("recent-messages");
  options.append($("lens-control"), $("archived").parentElement, recent, $("about"));
  recent.addEventListener("click", () => {
    options.hidePopover();
    menu.focus();
  });
  const folderProjectsLabel = folderProjects.closest("label");
  folderProjectsLabel.replaceChildren(folderProjects, " Projects in Folders");
  options.querySelector("#lens-control").after(folderProjectsLabel);
  store.phoneGhostty = !!phoneGhosttyBridge;
  aside.classList.toggle("hide-project-emoji", localStorage.getItem("showProjectEmoji") !== "true");
  const settings = $("settings");
  settings.textContent = "Settings…";
  settings.hidden = false;
  options.querySelector("#about").before(settings);
  const usageAgents = $("usage-agent-settings");
  usageAgents.hidden = false;
  let settingsFromUsage = false;
  settings.onclick = () => {
    settingsFromUsage = false;
    options.hidePopover();
    store.phoneSettings = "root";
  };
  usageAgents.onclick = () => {
    settingsFromUsage = true;
    store.phoneSettings = "agents";
  };
  $("phone-settings").addEventListener("close", () => {
    if (settingsFromUsage && $("phone-usage-sheet").open) usageAgents.focus();
    else menu.focus();
    focusCreatedSession();
  });
  $("about-sheet").addEventListener("close", () => menu.focus());
  menu.popoverTargetElement = options;
  const notes = $("phone-notes");
  aside.querySelector("footer").after($("core-update"));
  notes.append(aside.querySelector(".release-notes"));
  const showNotes = document.createElement("button");
  showNotes.textContent = "What’s New";
  showNotes.setAttribute("aria-haspopup", "dialog");
  showNotes.onclick = () => {
    options.hidePopover();
    // Asked for from the menu, so show the notes rather than a closed summary.
    for (const panel of notes.querySelectorAll("details")) panel.open = true;
    notes.showModal();
  };
  notes.onclose = () => menu.focus();
  options.querySelector("#about").before(showNotes);
  // The Mac workspace menu's order: Settings…, What’s New, Recent Messages…, About….
  showNotes.after(recent);
  options.addEventListener("change", () => { options.hidePopover(); menu.focus(); });
  header.prepend(menu);
  const trailing = document.createElement("div");
  trailing.className = "phone-trailing";
  const connection = document.createElement("button");
  connection.id = "phone-connection";
  connection.className = "connecting";
  connection.setAttribute("aria-label", "Connecting");
  connection.setAttribute("aria-describedby", "status");
  connection.setAttribute("aria-controls", "status");
  connection.setAttribute("aria-expanded", "false");
  connection.onclick = () => {
    const expanded = aside.classList.toggle("show-status");
    connection.setAttribute("aria-expanded", String(expanded));
  };
  const usage = $("agent-usage");
  trailing.append(usage);
  header.append($("computer"), trailing, options);
  header.after(connection, $("status").parentElement);
  $("new").textContent = "+";
  $("search").placeholder = "Search names";
  aside.append($("search").parentElement);
  const filters = $("search").parentElement;
  filters.append($("new"));
  phoneBatch = installSessionBatch({list: $("sessions"), phone: {options, menu, filters, trailing},
    state: () => ({online: store.online && !store.switching && !store.snapshot.err, snapshot: store.snapshot}),
    call: sessionAction, notice: showNotice, hidePane: hidden => store.pane?.hide?.(hidden)
  });
  const refreshSlot = document.createElement("span");
  recent.before(refreshSlot);
  mountToolbarRefresh(refreshSlot, {
    id: "phone-refresh", label: "Refresh Sessions", onClick: refreshWorkspace,
  });
  installPullRefresh($("sessions"), refreshWorkspace, () => refreshingWorkspace);
  // A visible sign that Archived Only is on; the Mac tints its toolbar button instead.
  const archivedChip = document.createElement("button");
  archivedChip.id = "phone-archived-chip";
  archivedChip.textContent = "Archived ✕";
  archivedChip.setAttribute("aria-label", "Archived Only is on. Turn off");
  archivedChip.onclick = () => {
    // Toggle quietly: a bubbling change would close the list options and focus its menu button.
    $("archived").checked = false;
    syncArchivedChip();
    draw();
    $("search").focus();
  };
  const syncArchivedChip = () => { archivedChip.hidden = !$("archived").checked; };
  $("archived").addEventListener("change", syncArchivedChip);
  syncArchivedChip();
  $("sessions").before(archivedChip);
  updatePhoneComputerTitle();
}
function updatePhoneComputerTitle() {
  if (phoneListToolbar) $("phone-computer-title").textContent = store.activeComputer ? computerName(store.activeComputer) : "Computers";
}
function syncPhoneRefreshHosts() {
  if (iosClient && window.moomuxPhoneRefresh) {
    const names = Object.fromEntries([...computers].map(saved => [saved, computerName(saved)]));
    invoke("sync_phone_refresh_hosts", { hosts: [...computers], names }).catch(console.error);
  }
}
syncPhoneRefreshHosts();
store.computerName = computerName;
store.deviceDefaults = { autofocusNewSession, mergeRightLinks };
function computerName(target) {
  return localStorage.getItem(`computer-nickname:${target}`) || localStorage.getItem(`computer-name:${target}`) || target;
}
function computerLabel(target) {
  const name = target && computerName(target);
  return name && name !== target ? `${name} (${target})` : target || "Local computer";
}
function saveComputer(target) {
  if (computers.has(target)) return;
  localStorage.setItem("computers", JSON.stringify([...computers, target]));
  computers.add(target);
  syncPhoneRefreshHosts();
}
function removeComputer(target) {
  localStorage.setItem("computers", JSON.stringify([...computers].filter(saved => saved !== target)));
  computers.delete(target);
  localStorage.removeItem(`computer-name:${target}`);
  localStorage.removeItem(`computer-nickname:${target}`);
  syncPhoneRefreshHosts();
  if (iosClient) invoke("sweep_phone_browsers", { host: target, sessions: [] }).catch(error => showNotice(String(error)));
  syncComputersView();
}
async function switchComputer(target, forgotten, fromNotice = false) {
  if (store.switching) return;
  if (target && !computers.has(target)) return;
  if (target === store.activeComputer) {
    dismissComputerMenu();
    computersView.close();
    return;
  }
  if (phoneClient && phoneBusy.length) {
    showNotice(`${phoneBusy[0]}… Switch computers when it finishes.`);
    return;
  }
  store.switching = true;
  computersView.setBusy(true);
  if (phoneListToolbar) $("phone-computer-menu").setAttribute("aria-busy", "true");
  refreshManageActions?.();
  if (sessionEdit) sessionEdit.update();
  updateInspector();
  try {
    const previousHost = localStorage.getItem("host");
    if (!fromNotice && phoneNotices) await phoneNotices.cancelPending();
    await invoke("switch_computer", {host: target});
    try {
      localStorage.setItem("host", target);
      if (forgotten) removeComputer(forgotten);
    } catch (error) {
      await invoke("switch_computer", {host: store.host});
      try {
        if (localStorage.getItem("host") !== previousHost) {
          if (previousHost === null) localStorage.removeItem("host");
          else localStorage.setItem("host", previousHost);
        }
      } finally {
        if (store.host || localSocket) watch();
      }
      throw error;
    }
    location.reload();
    return true;
  } catch (error) {
    store.switching = false;
    computersView.setBusy(false);
    if (phoneListToolbar) $("phone-computer-menu").removeAttribute("aria-busy");
    updateInspector();
    alert(`Could not switch computer: ${error}`);
    if (ios && !desktop) window.dispatchEvent(new Event("moomux-pairing-ready"));
  }
}
function dismissComputerMenu() {
  const menu = $("phone-computer-menu");
  if (!menu.matches(":popover-open")) return;
  menu.hidePopover();
  $("computer").focus({ preventScroll: true });
}
const computersView = mountComputers($("computers-root"), { edit: phoneClient, scan: iosClient }, {
  normalizeAddress: normalizeHost,
  confirm: confirmInDialog,
  notice: showNotice,
  switch: switchComputer,
  hidePane: () => store.pane?.hide(true),
  resumePane() {
    if (!store.pane || store.switching || document.querySelector("dialog[open]")) return false;
    store.pane.hide(false);
    return true;
  },
  saveAddress(target) {
    saveComputer(target);
    syncComputersView();
    // An attached terminal stays on its computer until the user selects a row.
    return phoneClient && !store.pane;
  },
  rename(target, nickname) {
    if (store.switching || !computers.has(target)) return;
    localStorage.setItem(`computer-nickname:${target}`, nickname);
    syncPhoneRefreshHosts();
    if (target === store.activeComputer && store.online) showSessionCount();
    syncComputersView();
  },
  forget(target) {
    if (store.switching || !computers.has(target)) return;
    if (target === store.activeComputer) {
      return switchComputer([...computers].find(saved => saved !== target) || "", target);
    }
    removeComputer(target);
  },
  scan: (current, reportError) => schedulePairing(() => readPairingScan(current, reportError)),
  openTailscale: event => invoke("open_external_url", { url: event.currentTarget.href })
    .catch(error => showNotice(String(error))),
});
if (ios || android) installPhoneDrawers();
syncComputersView();

function syncComputersView() {
  updatePhoneComputerTitle();
  const endpoints = localSocket ? ["", ...computers] : [...computers];
  computersView.update(endpoints.map(endpoint => ({
    endpoint,
    label: computerLabel(endpoint),
    active: endpoint === store.activeComputer,
    nickname: localStorage.getItem(`computer-nickname:${endpoint}`) || "",
    advertisedName: localStorage.getItem(`computer-name:${endpoint}`) || endpoint,
  })));
}
function chooseComputer(trigger) {
  if (store.switching || document.querySelector("dialog[open]")) return;
  return computersView.open("combined", trigger ?? $("mac-workspace-options") ?? document.activeElement);
}
if (phoneListToolbar) {
  const trigger = $("computer");
  const menu = $("phone-computer-menu");
  const back = window.moomuxAndroidRowMenuBack;
  let unmount;
  trigger.popoverTargetElement = menu;
  trigger.setAttribute("aria-haspopup", "menu");
  menu.addEventListener("beforetoggle", event => {
    if (event.newState === "open") {
      if (store.switching) event.preventDefault();
      else menu.style.setProperty("--computer-menu-top", `${trigger.getBoundingClientRect().top + 12}px`);
      return;
    }
    if (!unmount) return;
    back?.postMessage("close");
    unmount();
    unmount = undefined;
  });
  menu.addEventListener("toggle", event => {
    if (event.newState !== "open" || !menu.matches(":popover-open") || unmount) return;
    const targets = [...computers];
    const names = targets.map(computerName);
    const duplicates = new Set(names.filter((name, index) => names.indexOf(name) !== index));
    const items = targets.map((target, index) => ({
      type: "checkbox", checked: target === store.activeComputer,
      label: duplicates.has(names[index]) ? computerLabel(target) : names[index],
      onSelect(event) {
        // Keep the menu available when the write guard or the endpoint refuses.
        event.preventDefault();
        if (computers.has(target)) switchComputer(target);
      },
    }));
    if (items.length) items.push({ type: "separator" });
    items.push({
      label: "Manage Computers…", class: "manage-computers",
      glyph: '<svg viewBox="0 0 24 24"><path d="M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-6v2h2v1H8v-1h2v-2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm0 2v9h16V7Z"/></svg>',
      onSelect(event) {
        event.preventDefault();
        if (store.switching) return;
        dismissComputerMenu();
        computersView.open("manage", trigger);
      },
    });
    unmount = mountPhoneRowMenu(menu, {
      label: "Choose computer", items, onReady() {}, onClose: dismissComputerMenu,
    });
    back?.postMessage("open");
  });
  if (back) {
    window.addEventListener("moomux-android-row-menu-back", dismissComputerMenu);
    window.addEventListener("pagehide", () => menu.hidePopover());
  }
  menu.addEventListener("keydown", event => {
    if (event.key !== "Tab") return;
    event.stopPropagation();
    dismissComputerMenu();
  }, true);
} else {
  $("computer").onclick = () => chooseComputer(desktop ? $("mac-workspace-options") : $("computer"));
}
$("detail-computer").onclick = () => chooseComputer($("detail-computer"));

async function offerPairing(raw) {
  let link, title;
  try {
    link = parsePairingLink(raw);
    title = `Connect to ${link.name}?`;
  } catch (error) { title = error.message; }
  const endpoint = link && (link.host.includes(":") ? `[${link.host}]:${link.port}` : `${link.host}:${link.port}`);
  const target = link && normalizeHost(endpoint);
  const previousPane = store.pane;
  function resumeTerminal() {
    if (store.pane === previousPane && !store.switching && !document.querySelector("dialog[open]")) store.pane?.hide(false);
  }
  if (!document.querySelector("dialog[open]")) store.pane?.hide(true);
  const answer = await computersView.offerPairing({
    title, valid: Boolean(target), name: link?.name,
    address: link ? (link.port === 45876 ? link.host : endpoint) : "",
  }, connected => {
    if (connected && target === store.activeComputer) computersView.close();
    if (!connected || target === store.activeComputer) resumeTerminal();
  });
  try {
    if (answer && !store.switching) {
      saveComputer(target);
      localStorage.setItem(`computer-name:${target}`, answer.name);
      syncPhoneRefreshHosts();
      syncComputersView();
      if (target === store.activeComputer && store.online) showSessionCount();
      await switchComputer(target);
    }
  } finally {
    // A failed handoff returns to the previous terminal.
    if (answer && target !== store.activeComputer) resumeTerminal();
  }
}

// A handoff reloads the page. Keep the unoffered part of a native batch
// across that reload, and revalidate every link before presenting it.
const pendingPairingKey = "pending-pairing-links";
let pairingWork = Promise.resolve();
function schedulePairing(readLinks) {
  pairingWork = pairingWork.then(async () => {
    if (store.switching) return;
    const queue = JSON.parse(sessionStorage.getItem(pendingPairingKey) || "[]");
    queue.push(...await readLinks());
    sessionStorage.setItem(pendingPairingKey, JSON.stringify(queue));
    while (!store.switching && queue.length) {
      const raw = queue.shift();
      sessionStorage.setItem(pendingPairingKey, JSON.stringify(queue));
      await offerPairing(raw);
    }
    if (!queue.length) sessionStorage.removeItem(pendingPairingKey);
  }).catch(console.error);
  return pairingWork;
}

async function readPairingScan(current, reportError) {
  if (!current()) return [];
  try {
    const raw = (await invoke("scan_pairing_qr"))?.trim();
    // Never open unrelated codes. A dismissed chooser cannot start pairing.
    return current() && raw && /^moomux:\/\/connect(?:[/?#]|$)/i.test(raw) ? [raw] : [];
  } catch (error) {
    reportError(error);
    return [];
  }
}

function listenForPairing() {
  const drain = () => schedulePairing(() => invoke("take_pairing_links"));
  window.addEventListener("moomux-pairing-ready", drain);
  // A cold-start URL gets its own confirmation instead of a camera sheet.
  const firstRun = !computers.size && localStorage.getItem("host") === null;
  if (!firstRun) return drain();
  return schedulePairing(async () => {
    const links = await invoke("take_pairing_links");
    if (links.length || sessionStorage.getItem(pendingPairingKey) || computersView.hasAddress()) return links;
    return await computersView.scan(readPairingScan) || [];
  });
}
const phoneBusy = [];
const busyLabels = { EnsureTmux: "Starting tmux", StartFresh: "Starting fresh", KillTmux: "Killing tmux",
  DeleteSession: "Deleting session", CreateSession: "Creating session", AddProject: "Add project",
  UpdateProject: "Update project", RemoveProject: "Remove project" };
store.dispatch = sessionAction;
function sessionAction(method, args) {
  const work = invoke("session_action", { host: store.host, action: args ? {method, args} : {method} });
  // Slow writes and settings saves show a spinner in the Mac toolbar, as Swift's `busy` does.
  const label = macDesktop && (busyLabels[method] || (/^Set(?!Session|Folder|Project)/.test(method) && "Saving"));
  if (label) { const end = desktopToolbar.busy(label); work.then(end, end); }
  if (phoneClient && busyLabels[method]) {
    // Like the native app's `busy`: no computer switch while a write is in flight,
    // since a switch would drop its refusal and the form with it.
    const entry = busyLabels[method];
    phoneBusy.push(entry);
    const end = () => phoneBusy.splice(phoneBusy.indexOf(entry), 1);
    work.then(end, end);
  }
  return work;
}
function showNotice(message, options) { notices.show(message, options); }
$("recent-messages").hidden = !desktop && !phoneListToolbar;
$("recent-messages").onclick = notices.open;
let pendingCreatedId, attachWhenLive;
const openDesktopSettings = desktop ? installDesktopSettings(hidden => store.pane?.hide(hidden), focusCreatedSession,
  macDesktop ? () => invoke("list_font_families") : null, () => {
    updateCoreSettings(store.online && !store.switching);
    updateDesktopConnection(store.online && !store.switching);
  }, macDesktop ? updateWaitingMenuEmoji : null) : null;
function focusCreatedSession() {
  // The Create reply can beat the snapshot where tmux is up, so the new
  // session opens parked on details. Attach once it goes live, if still there.
  if (attachWhenLive && (attachWhenLive !== store.selected || store.pane || store.switching ||
      (phoneClient && !document.body.classList.contains("selected")))) attachWhenLive = null;
  if (attachWhenLive && canAttach(store.snapshot.views[attachWhenLive])) {
    attachWhenLive = null;
    openPane();
  }
  if (!pendingCreatedId) return;
  const shouldFocus = autofocusNewSession() &&
    (phoneClient ? !document.body.classList.contains("selected") : desktop);
  if (!shouldFocus || store.switching) {
    pendingCreatedId = null;
    return;
  }
  // The watch can deliver the new row before or after the Create reply.
  if ($("settings-sheet").open || $("phone-settings").open) return;
  if (!store.snapshot.views[pendingCreatedId]?.state || !store.snapshot.sessions?.some(s => s.id === pendingCreatedId)) return;
  const id = pendingCreatedId;
  pendingCreatedId = null;
  selectSession(id);
  if (!store.pane && store.snapshot.views[id].state === "parked") attachWhenLive = id;
}
const { showChanges, openTerminalFile, askDelete } = installForms({
  canCreate: () => store.online && !store.switching && !noPhoneProjects(),
  reviewTarget: id => store.online && !store.switching && store.selected === id &&
    store.snapshot.sessions?.find(s => s.id === id),
  sessionById: id => store.online && !store.switching && store.snapshot.sessions?.find(s => s.id === id),
  onDeleted: id => { if (phoneClient && store.selected === id) $("back").click(); },
  reviewLive: id => ["working", "needs-input", "background", "done"].includes(store.snapshot.views[id]?.state),
  phoneTag,
  onManageRefresh: refresh => { refreshManageActions = refresh; },
  sessionEdit, desktop, macDesktop,
  organization,
  host: store.host,
  sessionCreated(id, hint, maySelect) {
    if (hint) createHints.set(id, hint);
    pendingCreatedId = maySelect ? id : null;
    focusCreatedSession();
    if (store.selected === id) details();
  },
  inspectFiles: phoneClient,
  phoneGit: phoneClient && { available: phoneGitActions, run: runPhoneGit },
  call: sessionAction,
  hideSurface: hidden => store.pane?.hide?.(hidden),
  selection() {
    const session = (store.snapshot.sessions || []).find(s => s.id === store.selected);
    return session && {...session, state: store.snapshot.views[store.selected]?.state};
  },
  notice: showNotice,
});
// A webview reload can interrupt a handoff between the Rust acknowledgment
// and the storage write. Reconcile against the persisted choice on startup.
function copyNotice(text) {
  const flat = text.replace(/\s+/g, " ").trim();
  const lines = text.replace(/\n$/, "").split("\n").length;
  const shown = flat.length > 80 ? `${flat.slice(0, 40)} … ${flat.slice(-30)}` : flat;
  return `Copied ${lines > 1 ? `${lines} lines` : "text"} from the terminal: ${shown}`;
}

async function start() {
  if (localSocket || store.host) {
    try {
      await invoke("switch_computer", {host: store.host, restoring: true});
      watch();
    } catch (error) {
      $("status").textContent = `Could not open computer: ${error}`;
      await chooseComputer();
    }
  } else {
    $("status").textContent = "Choose a computer to connect.";
    await chooseComputer();
  }
  if (iosClient && window.moomuxPhoneRefresh) phoneNotices = installPhoneNotices();
  if (ios && !desktop) listenForPairing();
}

function installPhoneNotices() {
  let pending, read = 0, lastVisible;
  function visible() {
    const id = store.online && !store.switching && !document.hidden && document.body.classList.contains("selected") &&
      store.pane && !$("terminal").hidden && !document.querySelector("dialog[open]") ? store.selected : null;
    if (lastVisible === id) return;
    lastVisible = id;
    invoke("set_phone_visible", {host: store.activeComputer, id}).catch(console.error);
  }
  async function resolve() {
    if (!pending || store.switching) return;
    const route = pending;
    if (computers.has(route.host) && route.host !== store.activeComputer && route.navigation === phoneNavigation) {
      pending = null;
      // The destination reads the same native token after the switch barrier.
      if (await switchComputer(route.host, undefined, true)) return;
      await invoke("claim_phone_notice", {token:route.token});
      return resolve();
    } else if (computers.has(route.host) && route.navigation === phoneNavigation && !store.online) {
      return;
    }
    pending = null;
    if (!await invoke("claim_phone_notice", {token:route.token})) return;
    if (route.host !== store.activeComputer || !computers.has(route.host) || store.switching || !store.online ||
        route.navigation !== phoneNavigation) return;
    const session = store.snapshot.sessions?.find(s => s.id === route.id);
    const state = store.snapshot.views[route.id]?.state;
    if (!session || session.archived || !["needs-input", "working", "done", "background", "parked"].includes(state)) return;
    for (const dialog of document.querySelectorAll("dialog[open]")) dialog.close("cancel");
    if (state !== "parked" && store.pane && store.selected === route.id && !$("terminal").hidden) return;
    selectSession(route.id, { detailsOnly: state === "parked" });
  }
  async function receive() {
    const generation = ++read, navigation = phoneNavigation;
    const route = await invoke("phone_notice_route");
    if (generation !== read) return;
    pending = route && {...route, navigation};
    await resolve();
  }
  const wake = () => receive().catch(console.error);
  window.addEventListener("moomux-phone-notice", wake);
  document.addEventListener("visibilitychange", visible);
  new MutationObserver(visible).observe(document.body, {subtree:true, attributes:true, attributeFilter:["open"]});
  visible();
  wake();
  async function cancelPending() {
    ++read;
    const route = pending;
    pending = null;
    if (route) await invoke("claim_phone_notice", {token:route.token});
  }
  return {visible, cancelPending, resolve: () => resolve().catch(console.error)};
}
// A Swift import that wrote settings reloads the page, so start only after it.
swiftImport.then(changed => { if (!changed) start(); });
window.addEventListener("pagehide", () => {
  for (const [id, retained] of panes) release(id, retained, false);
  manualAttach.clear();
});
