<template>
<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute" aria-hidden="true">
  <symbol id="glyph-working" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6.5" pathLength="24" stroke-width="1" stroke-dasharray=".05 .95"/></symbol>
  <symbol id="glyph-background" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6"/><path d="M5 8h.1M8 8h.1M11 8h.1" stroke-width="2"/></symbol>
  <symbol id="glyph-done" viewBox="0 0 16 16"><g stroke-width="1.15"><circle cx="8" cy="8" r="6.45"/><path d="m5.3 8.3 2 2.2 3.5-4.8"/></g></symbol>
  <symbol id="glyph-needs-input" viewBox="0 0 16 16"><path fill="currentColor" stroke="none" fill-rule="evenodd" d="M8 1a7 7 0 1 1 0 14A7 7 0 0 1 8 1Zm-.8 3h1.6l-.2 5H7.4Zm0 6.5h1.6V12H7.2Z"/></symbol>
  <symbol id="glyph-parked" viewBox="0 0 16 16"><path stroke-width="1.05" d="M5.2 4.8a5.6 5.6 0 1 0 7.6 7.6 6.1 6.1 0 0 1-7.6-7.6Z"/><path stroke-width=".85" d="M9 .8h2l-2 2.4h2m1.1.3h1.6l-1.6 2h1.6m-4.3.5h1.5L9.4 8h1.5"/></symbol>
  <symbol id="glyph-unknown" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6"/><path d="M6.2 6.1c0-2.1 4-2.1 4 0 0 1.4-2.2 1.4-2.2 3M8 11h.1"/></symbol>
</svg>
<MacToolbar v-if="desktop" />
<main>
  <Sidebar />
  <dialog id="select-sheet" aria-labelledby="select-sheet-title"><h2 id="select-sheet-title"></h2><div class="select-sheet-list"></div></dialog>
  <dialog id="phone-notes" aria-labelledby="phone-notes-title">
    <header><h2 id="phone-notes-title">What’s New</h2><form method="dialog"><button data-close>Done</button></form></header>
  </dialog>
  <MacNotesSheet v-if="desktop" />
  <AboutSheet />
  <section id="detail">
    <header :data-tauri-drag-region="macDesktop ? '' : null"><button id="back" aria-label="‹ Sessions" title="Back to sessions"><span class="header-label">‹ Sessions</span><svg class="phone-glyph" aria-hidden="true" viewBox="0 0 24 24"><path d="m15 4-8 8 8 8"/></svg></button><strong id="title">Workspace</strong>
      <span id="selected-quip" hidden><span></span></span>
      <button id="detail-computer" aria-label="Choose computer" title="Choose computer">
        <svg aria-hidden="true" width="18" height="16" viewBox="0 0 18 16" fill="none" stroke="currentColor" stroke-width="1.4"><rect x="1" y="1" width="16" height="10" rx="2"/><path d="M9 11v3m-4 0h8"/></svg>
      </button>
      <button id="pane-changes" type="button" aria-label="View Changes" title="View Changes" hidden><span class="header-label">+/−</span><svg class="phone-glyph" aria-hidden="true" viewBox="0 0 24 24"><path d="M5 5v6m-3-3h6m-2 13L18 3m-2 15h6"/></svg></button>
      <button v-if="!desktop" id="manage" aria-label="Actions…" title="Actions…" hidden><span class="header-label">Actions…</span><svg class="phone-glyph" aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M8 12h.1m3.9 0h.1m3.9 0h.1"/></svg></button>
      <Teleport v-if="desktop" :to="layout.wide ? '.mac-toolbar-actions' : '#detail > header'" defer>
        <div class="mac-toolbar-terminal-actions" role="group" aria-label="Terminal actions"></div>
      </Teleport>
      <Teleport to=".mac-toolbar-terminal-actions" :disabled="!desktop" defer>
        <button id="detach" aria-label="Detach from tmux" aria-description="The tmux session keeps running." title="Detach from tmux — keep the session running" hidden><span class="header-label">Detach</span><svg class="phone-glyph" aria-hidden="true" viewBox="0 0 24 24"><path d="M11 4H5v16h6m-1-8h11m-5-5 5 5-5 5"/></svg></button>
      </Teleport>
      <Teleport to=".mac-toolbar-terminal-actions" :disabled="!desktop" defer>
        <button id="terminal-info" type="button" title="Session details (⌘I)" aria-controls="placeholder" aria-expanded="false" aria-keyshortcuts="Meta+I" hidden>Info</button>
      </Teleport>
    </header>
    <div id="placeholder"><div id="session-context"><h1 id="heading">Select a session</h1>
      <section id="create-hint" hidden><h2>Last Action</h2><p id="create-hint-text"></p></section>
      <p id="description">Choose a session to see its status and terminal.</p>
      <div id="phone-git-actions" hidden><button id="phone-changes">View Changes</button><button id="phone-review">Review in tmux</button><small id="detail-review-hint" hidden>Review needs a live session.</small></div>
      <div id="detail-change-status" hidden><span class="context-row"><span>Changes</span><b></b></span></div>
      <section id="detail-pr" hidden><h2>Pull Request</h2><div id="detail-pr-fields"></div></section>
      <section id="phone-first-prompt" aria-labelledby="first-prompt-title" hidden>
        <h2 id="first-prompt-title">First Prompt</h2>
        <p id="first-prompt-text"></p>
      </section>
      </div><p id="pane-error" role="alert"></p><button id="attach" hidden>Attach terminal</button>
      <div id="detail-links" role="navigation" aria-label="Session links" hidden><a id="detail-ticket-link">Ticket</a><a id="detail-pr-link">Pull Request</a><a id="detail-merge-link" hidden>Open in MergeRight</a></div>
      <div id="phone-detail-edits" hidden>
        <button id="detail-folder">Folder <span></span></button>
        <button id="detail-pin">Pin to Top</button><button id="detail-protect">Protect from Deletion</button><button id="detail-archive">Archive</button>
        <button id="detail-rename">Rename…</button><button id="detail-tags">Tags…</button>
      </div>
      <div id="phone-detail-lifecycle" hidden><button id="detail-park">Kill tmux</button><button id="detail-delete">Delete Session…</button></div>
      <span id="mac-inspector-actions" hidden><button id="inspector-review">Review</button> <button id="inspector-diff-tool">Open in Diff Tool</button></span>
      <dl id="mac-inspector-fields" hidden></dl>
    </div>
    <div id="terminal" hidden></div>
    <template id="terminal-keys" v-html="terminalKeys"></template>
  </section>
</main>
<div id="recent-messages-root"></div>
<PhoneSettings v-if="phoneClient" />
<SettingsSheet />
<HiddenModelsSheet />
<ProjectSheet />
<MacAlert />
<div id="phone-computer-menu" popover></div>
<div id="computers-root"></div>
<CreateSheet />
<ManageSheet />
<SessionEditSheet />
<OrganizeSheet />
<FolderControls />
<DiffSheet />
<FileSheet />
</template>

<script setup>
import CreateSheet from "./components/CreateSheet.vue";
import ManageSheet from "./components/ManageSheet.vue";
import DiffSheet from "./components/DiffSheet.vue";
import FileSheet from "./components/FileSheet.vue";
import SessionEditSheet from "./components/SessionEditSheet.vue";
import OrganizeSheet from "./components/OrganizeSheet.vue";
import FolderControls from "./components/FolderControls.vue";
import { desktop, macDesktop, phoneClient } from "./platform.js";
import { layout } from "./mac-toolbar.js";
import MacToolbar from "./components/MacToolbar.vue";
import Sidebar from "./components/Sidebar.vue";
import MacNotesSheet from "./components/MacNotesSheet.vue";
import AboutSheet from "./components/AboutSheet.vue";
import PhoneSettings from "./components/PhoneSettings.vue";
import SettingsSheet from "./components/SettingsSheet.vue";
import HiddenModelsSheet from "./components/HiddenModelsSheet.vue";
import ProjectSheet from "./components/ProjectSheet.vue";
import MacAlert from "./components/MacAlert.vue";
// Native <template> elements hold inert markup in .content; v-html fills that, plain children would not.
const aboutFrame = '<iframe title="Version and acknowledgements" sandbox src="about.html"></iframe>';
const terminalKeys = `
      <div class="terminal-keybar" role="group" aria-label="Terminal keys">
        <button data-key="Escape" aria-label="Send Escape">Esc</button>
        <button data-key="Tab" aria-label="Send Tab">Tab</button>
        <button data-key="ArrowLeft" aria-label="Send Arrow Left">←</button>
        <button data-key="ArrowDown" aria-label="Send Arrow Down">↓</button>
        <button data-key="ArrowUp" aria-label="Send Arrow Up">↑</button>
        <button data-key="ArrowRight" aria-label="Send Arrow Right">→</button>
        <button data-key="Backspace" aria-label="Send Backspace">⌫</button>
      </div>
    `;
</script>

<style>
#app { display: contents; }
</style>
