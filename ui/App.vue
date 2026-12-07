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
  <section id="detail">
    <header><button id="back" aria-label="‹ Sessions" title="Back to sessions"><span class="header-label">‹ Sessions</span><svg class="phone-glyph" aria-hidden="true" viewBox="0 0 24 24"><path d="m15 4-8 8 8 8"/></svg></button><strong id="title">Workspace</strong>
      <span id="selected-quip" hidden><span></span></span>
      <button id="detail-computer" aria-label="Choose computer" title="Choose computer">
        <svg aria-hidden="true" width="18" height="16" viewBox="0 0 18 16" fill="none" stroke="currentColor" stroke-width="1.4"><rect x="1" y="1" width="16" height="10" rx="2"/><path d="M9 11v3m-4 0h8"/></svg>
      </button>
      <button id="pane-changes" type="button" aria-label="View Changes" title="View Changes" hidden><span class="header-label">+/−</span><svg class="phone-glyph" aria-hidden="true" viewBox="0 0 24 24"><path d="M5 5v6m-3-3h6m-2 13L18 3m-2 15h6"/></svg></button>
      <button id="manage" aria-label="Actions…" title="Actions…" hidden><span class="header-label">Actions…</span><svg class="phone-glyph" aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M8 12h.1m3.9 0h.1m3.9 0h.1"/></svg></button>
      <button id="terminal-info" type="button" title="Session details (⌘I)" aria-controls="placeholder" aria-expanded="false" aria-keyshortcuts="Meta+I" hidden>Info</button>
      <button id="detach" aria-label="Detach from tmux" aria-description="The tmux session keeps running." title="Detach from tmux — keep the session running" hidden><span class="header-label">Detach</span><svg class="phone-glyph" aria-hidden="true" viewBox="0 0 24 24"><path d="M11 4H5v16h6m-1-8h11m-5-5 5 5-5 5"/></svg></button></header>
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
<dialog id="phone-settings" aria-labelledby="phone-settings-title">
  <header>
    <button id="phone-settings-back" hidden>Back</button>
    <h2 id="phone-settings-title">Settings</h2>
    <form method="dialog"><button autofocus data-close>Done</button></form>
  </header>
  <div class="phone-settings-body">
    <section id="phone-settings-root">
      <button id="phone-agent-settings" class="destination">Agents &amp; Models</button>
      <fieldset id="phone-new-defaults"><legend>New Sessions</legend></fieldset>
      <p>Opening new sessions is a device preference. The prompt and terminal pane defaults are shared on <span class="settings-computer"></span>.</p>
      <fieldset id="phone-device-prefs"><legend>This Device</legend></fieldset>
      <fieldset id="phone-renderer-prefs" hidden>
        <legend>Terminal Renderer</legend>
        <label><input id="phone-use-ghostty" type="checkbox" role="switch" aria-describedby="phone-renderer-help">Use Ghostty</label>
        <p id="phone-renderer-help">Turn off to use xterm.js. Both use the same colors, from the Ghostty config file on the computer. Applies the next time you open a terminal.</p>
      </fieldset>
      <button id="list-usage-settings" class="destination" type="button">Usage Settings</button>
    </section>
    <section id="phone-settings-agents" hidden></section>
    <p id="phone-settings-message" role="status"></p>
    <button id="phone-settings-retry" hidden>Reload Shared Settings</button>
  </div>
</dialog>
<SettingsSheet />
<HiddenModelsSheet />
<ProjectSheet />
<MacAlert />
<div id="phone-computer-menu" popover></div>
<div id="computers-root"></div>
<dialog id="create-sheet" class="mac-compact-dialog" aria-labelledby="create-title">
  <form id="create-form">
    <h2 id="create-title">New session</h2>
    <div class="create-body">
      <p class="error" role="alert"></p>
      <div class="create-group create-project">
        <label><span id="create-project-label">Project</span><select name="Project" aria-labelledby="create-project-label" required></select></label>
      </div>
      <small id="create-project-help" hidden>Choose the project to start the session in.</small>
      <div class="create-group">
        <label><span class="prompt-caption">First prompt</span><textarea name="Prompt" rows="4" placeholder="What should the agent do?"></textarea></label>
        <div class="prompt-tools">
          <div class="prompt-pickers">
            <button type="button" id="prompt-attach" aria-label="Attach" title="Attach" hidden>
              <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m8 15 8-8a2 2 0 1 0-3-3l-7 7a4 4 0 0 0 6 6L21 8"/></svg>
            </button>
            <button type="button" id="prompt-snippets" popovertarget="prompt-snippet-menu" aria-label="Snippets" aria-haspopup="menu" title="Snippets" hidden>
              <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m14 2-10 12h7l-1 8 10-13h-7z"/></svg>
            </button>
            <label>
              <span>Attach files</span>
              <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m8 15 8-8a2 2 0 1 0-3-3l-7 7a4 4 0 0 0 6 6L21 8"/></svg>
              <input type="file" id="files" multiple>
            </label>
          </div>
          <div id="prompt-snippet-menu" popover></div>
          <label class="agent-model-picker">
            <span id="agent-choice-face" aria-hidden="true"></span>
            <select name="Agent" aria-label="Agent and model"></select>
          </label>
          <button type="button" id="mac-agent-model" aria-haspopup="menu"
            popovertarget="mac-agent-model-menu" hidden><span aria-hidden="true"></span></button>
          <div id="mac-agent-model-menu" popover role="menu"></div>
          <select name="Thinking" aria-label="Thinking"></select>
        </div>
        <label id="opencode-row" hidden>OpenCode agent<select name="OpenCodeAgent"></select></label>
        <small id="opencode-note" role="status" hidden></small>
        <label hidden id="permission"><input type="checkbox" name="Dangerous"> Skip permissions for this session</label>
        <div id="upload-recovery" hidden>
          <p id="upload-error" role="alert"></p>
          <p id="upload-remaining"></p>
          <button type="button" id="retry-upload">Retry upload</button>
          <button type="button" id="skip-upload">Skip remaining files</button>
        </div>
      </div>
      <div class="create-group">
        <label>Name<input name="Name" placeholder="From branch or prompt"></label>
        <fieldset id="branches"><legend>Branch</legend>
          <label><span id="create-branch-label">Resume existing</span><input name="Branch" placeholder="Existing branch"></label>
          <label>Base branch<input name="BaseBranch" placeholder="The repo’s default"></label>
        </fieldset>
      </div>
      <div class="create-group">
        <label>Ticket<input name="Ticket"></label>
        <label><span id="create-pr-label">Pull request</span><input name="PR"></label>
      </div>
    </div>
    <div class="buttons"><button type="button" data-close>Cancel</button><button id="submit-create">Create session</button></div>
  </form>
</dialog>
<dialog id="manage-sheet" class="mac-compact-dialog" aria-labelledby="manage-title">
  <div class="manage-grabber" aria-hidden="true"></div>
  <div class="manage-header">
    <h2 id="manage-title" tabindex="-1" autofocus></h2>
  </div>
  <div class="manage-content">
    <div class="pane-actions manage-card" role="group" aria-label="Terminal">
      <button id="pane-new" type="button" hidden>New Session</button>
      <button id="pane-browser" type="button" hidden>Browser</button>
      <button id="pane-attach-files" type="button" hidden>Attach Files</button>
      <button id="pane-details" type="button" hidden>Details</button>
      <button id="pane-detach" type="button" aria-description="The tmux session keeps running." hidden>Detach from tmux</button>
      <label id="manage-size" hidden><span id="phone-size-label">Text Size</span> <select id="phone-terminal-size" aria-labelledby="phone-size-label"></select></label>
    </div>
    <form id="session-fields">
      <label>Name<input name="name" required></label>
      <label>Folder<input name="folder" placeholder="Top level"></label>
      <label>Ticket<input name="ticket"></label><label>Pull request<input name="pr"></label>
      <button>Save changes</button>
    </form>
    <div class="buttons wrap">
      <div class="manage-card" role="group" aria-label="Links">
        <button id="phone-ticket-link" hidden>Ticket</button><button id="phone-pr-link" hidden>Pull Request</button>
        <button id="phone-merge-link" hidden>Open in MergeRight</button>
      </div>
      <div class="manage-card" role="group" aria-label="Manage session">
        <button id="organize" hidden><span class="action-label">Organize…</span><span class="manage-folder" aria-hidden="true" hidden></span></button>
        <button id="pin"><span class="action-label"></span></button>
        <button id="manage-protect" hidden><span class="action-label"></span></button>
        <button id="archive"><span class="action-label"></span></button>
        <button id="edit-session" hidden><span class="action-label">Edit…</span></button>
        <button id="edit-tags" hidden><span class="action-label">Tags…</span></button>
      </div>
      <div class="manage-card manage-destructive" role="group" aria-label="Stop or delete session">
        <button id="park"><span class="action-label"></span></button>
        <button id="delete"><span class="action-label">Delete Session…</span></button>
      </div>
      <div class="manage-card" role="group" aria-label="More Tools">
        <p class="manage-extra-heading" aria-hidden="true">More Tools</p>
        <button id="review">Review in tmux</button><button id="changes">View Changes</button>
        <button id="pane-computer" type="button" hidden>Choose Computer</button>
        <label id="manage-reader" hidden><input id="terminal-screen-reader" type="checkbox"><span>Screen Reader Mode for Web Terminals</span></label>
      </div>
    </div>
    <p class="error" role="alert"></p>
  </div>
  <button data-close type="button">Close</button>
</dialog>
<dialog id="edit-session-sheet" class="mac-compact-dialog" aria-labelledby="edit-session-title">
  <form id="apple-session-fields">
    <h2 id="edit-session-title"></h2>
    <div id="edit-identity"><label><span>Name</span><input name="name" placeholder="Name" autocapitalize="none"></label>
      <div id="edit-agent-fields"><div class="edit-agent-row"><label for="session-agent">Agent</label><select id="session-agent" name="agent"></select></div>
        <label><input type="checkbox" name="dangerous"> Skip permission prompts</label>
      </div>
    </div>
    <p id="edit-session-help" hidden>Renaming also renames the tmux session. A new agent takes effect the next time this session is opened — the one already running keeps what it was launched with.</p>
    <div id="edit-tag-fields"><label><span>Ticket URL</span><input name="ticket" placeholder="Ticket URL" autocapitalize="none"></label>
      <label><span>PR URL</span><input name="pr" placeholder="PR URL" autocapitalize="none"></label></div>
    <p class="error" role="alert"></p>
    <button type="button" id="cancel-session-edit">Cancel</button><button id="save-session-edit">Save</button>
  </form>
</dialog>
<dialog id="organize-sheet" class="mac-compact-dialog" aria-labelledby="organize-title">
  <h2 id="organize-title"></h2>
  <label>Move to folder<select id="organize-folder"></select></label>
  <div id="phone-folder-menu" hidden></div>
  <label id="new-session-folder-field" hidden><span>Name</span><input id="new-session-folder" autocapitalize="none"></label>
  <button id="organize-file">Move to folder</button>
  <div id="move-controls" class="buttons"><button id="move-up">Move Up</button><button id="move-down">Move Down</button></div>
  <p id="organize-error" class="error" role="alert"></p><button id="organize-close">Close</button>
</dialog>
<dialog id="folder-controls" class="mac-compact-dialog" aria-labelledby="folder-title">
  <h2 id="folder-title"></h2>
  <p id="folder-scope"></p>
  <div id="folder-commands" class="buttons wrap">
    <button id="folder-rename">Rename…</button><button id="folder-archive">Archive All</button>
    <button id="folder-unarchive">Unarchive All</button><button id="folder-delete">Delete folder</button>
  </div>
  <form id="folder-form" hidden>
    <label><span>Name</span><input id="folder-name" required></label><button id="folder-save"></button>
  </form>
  <p id="folder-error" class="error" role="alert"></p><button id="folder-close">Close</button>
</dialog>
<dialog id="action-confirmation" class="mac-compact-dialog" aria-labelledby="action-title" aria-describedby="action-status">
  <h2 id="action-title"></h2><p id="action-status" role="status"></p>
  <p class="error" role="alert"></p>
  <div class="buttons"><button id="cancel-action" autofocus>Cancel</button></div>
</dialog>
<dialog id="diff-sheet" class="mac-compact-dialog" aria-label="Changes">
  <header id="diff-heading">
    <button id="diff-back" aria-label="Back to changed files" hidden>‹ Changes</button>
    <h2 id="diff-title">Changes</h2>
    <button id="diff-reader-more" type="button" aria-label="More" popovertarget="diff-reader-menu" hidden>⋯</button>
    <div id="diff-reader-menu" popover role="group" aria-label="File review options">
      <button id="diff-reader-markdown" type="button" hidden>Show Rendered, Before and After</button>
      <button id="diff-reader-find" type="button" disabled>Find</button>
    </div>
  </header>
  <p id="diff-summary"></p><div id="diff-list" hidden></div><div id="changed-files" role="group" aria-label="Current files"></div><pre id="patch"></pre>
  <div class="diff-actions">
    <div class="diff-find" hidden>
      <input type="search" aria-label="Find in changes" placeholder="Find in changes" autocapitalize="none" spellcheck="false">
      <div class="diff-find-steps">
        <button aria-label="Previous Match">↑</button><output aria-live="polite"></output><button aria-label="Next Match">↓</button>
        <button aria-label="Close find">Done</button>
      </div>
    </div>
    <label hidden><input type="checkbox" id="diff-whitespace"> Hide Whitespace Changes</label>
    <button id="diff-find-open" hidden>Find</button> <button id="diff-refresh" hidden>Refresh Changes</button> <button data-close>Close</button>
  </div>
</dialog>
<dialog id="file-sheet" class="mac-compact-dialog" aria-labelledby="file-title"><button id="file-back" data-close>‹ Changes</button><h2 id="file-title"></h2><p id="file-status" role="status"></p><pre id="file-content"></pre></dialog>
</template>

<script setup>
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
