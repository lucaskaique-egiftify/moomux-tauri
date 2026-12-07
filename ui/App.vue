<template>
<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute" aria-hidden="true">
  <symbol id="glyph-working" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6.5" pathLength="24" stroke-width="1" stroke-dasharray=".05 .95"/></symbol>
  <symbol id="glyph-background" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6"/><path d="M5 8h.1M8 8h.1M11 8h.1" stroke-width="2"/></symbol>
  <symbol id="glyph-done" viewBox="0 0 16 16"><g stroke-width="1.15"><circle cx="8" cy="8" r="6.45"/><path d="m5.3 8.3 2 2.2 3.5-4.8"/></g></symbol>
  <symbol id="glyph-needs-input" viewBox="0 0 16 16"><path fill="currentColor" stroke="none" fill-rule="evenodd" d="M8 1a7 7 0 1 1 0 14A7 7 0 0 1 8 1Zm-.8 3h1.6l-.2 5H7.4Zm0 6.5h1.6V12H7.2Z"/></symbol>
  <symbol id="glyph-parked" viewBox="0 0 16 16"><path stroke-width="1.05" d="M5.2 4.8a5.6 5.6 0 1 0 7.6 7.6 6.1 6.1 0 0 1-7.6-7.6Z"/><path stroke-width=".85" d="M9 .8h2l-2 2.4h2m1.1.3h1.6l-1.6 2h1.6m-4.3.5h1.5L9.4 8h1.5"/></symbol>
  <symbol id="glyph-unknown" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6"/><path d="M6.2 6.1c0-2.1 4-2.1 4 0 0 1.4-2.2 1.4-2.2 3M8 11h.1"/></symbol>
</svg>
<main>
  <aside>
    <header><strong>Moomux</strong><button id="new" disabled aria-label="New session">New…</button><button id="computer" aria-label="Choose computer">Computer…</button></header>
    <div class="filters">
      <input id="search" type="search" placeholder="Find a session" aria-label="Find a session">
      <label><input id="archived" type="checkbox"> Archived Only</label>
      <label id="lens-control" hidden><input id="folder-first" type="checkbox" disabled> Group by Folder</label>
    </div>
    <p id="list-state" aria-live="polite" hidden></p>
    <nav id="sessions" aria-label="Sessions"></nav>
    <details id="agent-usage" hidden>
      <summary aria-label="Agent usage"><span id="usage-line"></span></summary>
      <div id="usage-detail"></div>
      <label id="phone-quota-pref" hidden><input type="checkbox" id="phone-free-quota"> Show free quota</label>
    </details>
    <footer><span id="status" role="status">Connecting…</span>
      <button id="mac-notes-history" aria-haspopup="dialog" hidden>What’s New</button>
      <button id="about" aria-haspopup="dialog" hidden>About…</button>
      <button id="recent-messages" type="button" aria-haspopup="dialog" hidden>Recent Messages…</button>
      <button id="settings" aria-haspopup="dialog" hidden>Settings…</button>
    </footer>
    <section class="release-notes" aria-label="Release notes">
      <p id="core-update" hidden></p>
      <details id="mac-core-update" hidden>
        <summary></summary>
        <p>Update the core on the computer running <code>moomux serve</code>. For a Homebrew install, run <code>brew update &amp;&amp; brew upgrade moomux</code>; otherwise use the original install method. Restart the core after upgrading. This does not update Moomux.</p>
      </details>
      <details id="mac-app-update" hidden><summary></summary><p></p></details>
      <details id="app-notes" hidden><summary></summary><div></div></details>
      <details id="core-notes" hidden><summary></summary><div></div></details>
    </section>
  </aside>
  <dialog id="mac-notes-sheet" class="mac-compact-dialog" aria-labelledby="mac-notes-title">
    <h2 id="mac-notes-title">What’s New</h2>
    <div class="mac-notes-body"></div>
    <form method="dialog"><button autofocus data-close>Done</button></form>
  </dialog>
  <dialog id="phone-usage-sheet" aria-label="Usage">
    <header><h2>Usage</h2><form method="dialog"><button data-close>Done</button></form></header>
    <button id="open-usage-settings" type="button">Usage Settings</button>
    <button id="usage-agent-settings" type="button" hidden>Manage Agents &amp; Models</button>
  </dialog>
  <dialog id="phone-usage-settings" aria-label="Usage Settings">
    <header><h2>Usage Settings</h2><form method="dialog"><button data-close>Done</button></form></header>
    <h3>Display on This Device</h3>
    <label><input id="settings-free-quota" type="checkbox"> Show Free Quota</label>
    <h3 id="phone-usage-host"></h3>
    <p id="phone-usage-advice"></p><code id="phone-usage-command"></code>
  </dialog>
  <dialog id="select-sheet" aria-labelledby="select-sheet-title"><h2 id="select-sheet-title"></h2><div class="select-sheet-list"></div></dialog>
  <dialog id="phone-notes" aria-labelledby="phone-notes-title">
    <header><h2 id="phone-notes-title">What’s New</h2><form method="dialog"><button data-close>Done</button></form></header>
  </dialog>
  <dialog id="about-sheet" class="mac-compact-dialog" aria-labelledby="about-title">
    <h2 id="about-title">About Moomux</h2>
    <template v-html="aboutFrame"></template>
    <form method="dialog"><button autofocus data-close>Done</button></form>
  </dialog>
  <DetailPane />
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
import { phoneClient } from "./platform.js";
import PhoneSettings from "./components/PhoneSettings.vue";
import SettingsSheet from "./components/SettingsSheet.vue";
import HiddenModelsSheet from "./components/HiddenModelsSheet.vue";
import ProjectSheet from "./components/ProjectSheet.vue";
import MacAlert from "./components/MacAlert.vue";
import DetailPane from "./components/DetailPane.vue";
// Native <template> elements hold inert markup in .content; v-html fills that, plain children would not.
const aboutFrame = '<iframe title="Version and acknowledgements" sandbox src="about.html"></iframe>';
</script>

<style>
#app { display: contents; }
</style>
