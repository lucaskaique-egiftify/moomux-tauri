<!-- The Changes sheet and the desktop Changes window: forms.js, phone-changes.js and desktop-changes.js build their rows by hand on top of Hunkwork. -->
<template>
<dialog id="diff-sheet" class="mac-compact-dialog" aria-label="Changes">
  <header id="diff-heading">
    <button id="diff-back" aria-label="Back to changed files" hidden>‹ Changes</button>
    <h2 id="diff-title">Changes</h2>
    <button id="diff-reader-more" type="button" aria-label="More" popovertarget="diff-reader-menu" hidden>⋯</button>
    <div id="diff-reader-menu" popover role="group" aria-label="File review options">
      <button id="diff-reader-markdown" type="button" hidden>Show Rendered, Before and After</button>
      <button id="diff-reader-find" type="button" disabled>Find</button>
      <button id="diff-open-working-file" type="button" hidden>Open working-tree file</button>
      <button id="diff-compare-branch" type="button" hidden>Compare branch</button>
      <label hidden><input type="checkbox" id="diff-wrap"> Wrap lines</label>
    </div>
  </header>
  <nav id="phone-diff-sources" aria-label="Review source" hidden>
    <button data-phone-source="working" aria-pressed="false">Working tree</button>
    <button data-phone-source="unpushed" aria-pressed="false">Unpushed</button>
    <button data-phone-source="history" aria-pressed="false">History</button>
  </nav>
  <section id="phone-diff-history" aria-label="Commits" hidden>
    <p id="phone-diff-basis"></p>
    <div id="phone-diff-commits"></div>
    <button id="phone-diff-older" hidden>Load older commits</button>
  </section>
  <section id="phone-diff-commit" aria-labelledby="phone-diff-subject" hidden>
    <h3 id="phone-diff-subject" tabindex="-1"></h3>
    <p id="phone-diff-author"></p>
    <p id="phone-diff-message"></p>
  </section>
  <p id="phone-diff-status" role="status" hidden></p>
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
<dialog id="desktop-changes" aria-labelledby="desktop-changes-title">
  <header class="changes-header">
    <h2 id="desktop-changes-title">Changes</h2>
    <p id="desktop-changes-session"></p>
    <div class="changes-controls"><button data-refresh>Refresh</button><button data-close>Close</button></div>
  </header>
  <div class="changes-scopes">
    <nav aria-label="Review source">
      <button data-source="working" aria-pressed="true" autofocus>Working tree</button>
      <button data-source="unpushed" aria-pressed="false">Unpushed</button>
      <button data-source="history" aria-pressed="false">History</button>
    </nav>
    <p data-basis></p>
    <p data-status role="status"></p>
  </div>
  <div class="changes-body">
    <section id="changes-commit-list" data-commit-section class="changes-history" aria-label="Commits" hidden>
      <div class="changes-history-columns" aria-hidden="true"><span>Commit</span><span>Author</span><span>Age</span></div>
      <div data-commits class="changes-list"></div>
      <button data-more hidden>Load older commits</button>
      <div data-commit-detail class="changes-commit-detail" hidden>
        <strong data-commit-subject></strong>
        <p data-commit-message hidden></p>
        <p data-commit-metadata></p>
      </div>
    </section>
    <div data-history-divider class="changes-divider changes-history-divider" role="separator" aria-label="History height" aria-orientation="horizontal" aria-controls="changes-commit-list" tabindex="0" hidden></div>
    <div id="changes-file-list" class="changes-sidebar">
      <section aria-label="Changed files">
        <div class="changes-file-list-heading">
          <h3 data-files-heading>Files</h3>
          <button data-file-options type="button" popovertarget="changes-file-options" aria-label="File list options" title="File list options">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true">
              <circle cx="8" cy="8" r="6"/><path d="M5 6h6M6 8h4m-3 2h2"/>
            </svg>
            <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" aria-hidden="true"><path d="m2 4 3 3 3-3"/></svg>
          </button>
          <div id="changes-file-options" class="changes-menu" popover aria-label="File list options">
            <button data-all-files type="button" aria-pressed="true">All files</button>
            <button data-bookmark-filter type="button" aria-pressed="false">Only bookmarked files</button>
            <hr data-bookmark-divider>
            <button data-flat-files type="button" aria-pressed="false">Flat list</button>
            <button data-fold-folders type="button">Collapse all folders</button>
          </div>
        </div>
        <input data-file-filter type="search" aria-label="Filter files" placeholder="Filter path">
        <div data-files class="changes-list"></div>
      </section>
    </div>
    <div data-files-divider class="changes-divider changes-files-divider" role="separator" aria-label="File list width" aria-orientation="vertical" aria-controls="changes-file-list" tabindex="0"></div>
    <section class="changes-review" aria-label="Selected diff">
      <div class="changes-review-heading">
        <output data-hunk-count></output>
        <div class="changes-controls">
          <button data-prev-hunk aria-label="Previous change" title="Previous change">↑</button>
          <button data-next-hunk aria-label="Next change" title="Next change">↓</button>
          <button data-preview-markdown hidden>Preview Markdown</button>
          <button data-bookmark-current aria-label="Bookmark file" aria-pressed="false"></button>
          <button data-find-open aria-label="Find"></button>
          <label><input data-wrap-lines type="checkbox"> Wrap lines</label>
          <label><input data-whitespace type="checkbox"> Ignore whitespace</label>
          <select data-layout aria-label="Diff layout"><option value="split">Side by side</option><option value="unified">Unified</option></select>
        </div>
      </div>
      <div class="changes-find changes-controls" data-find hidden>
        <input type="search" aria-label="Find in diff" placeholder="Find in diff…">
        <output data-find-count aria-live="polite"></output>
        <button data-find-prev aria-label="Previous match">↑</button>
        <button data-find-next aria-label="Next match">↓</button>
        <button data-find-close aria-label="Close find">Done</button>
      </div>
      <div class="changes-diff-area">
        <div data-pinned-file class="changes-pinned-file" hidden></div>
        <div data-diff class="changes-diff" role="region" aria-label="File diff" tabindex="0"></div>
        <div data-split-scrollbars class="changes-split-scrollbars" hidden>
          <div data-scroll-side="LEFT" role="region" aria-label="Scroll left diff pane horizontally" tabindex="0"><div></div></div>
          <div data-scroll-side="RIGHT" role="region" aria-label="Scroll right diff pane horizontally" tabindex="0"><div></div></div>
        </div>
      </div>
    </section>
  </div>
  <div data-file-menu class="changes-menu" popover aria-label="File actions">
    <button data-copy-file-path type="button" autofocus>Copy path</button>
    <button data-open-file type="button">Open file</button>
    <button data-menu-preview-markdown type="button">Preview Markdown</button>
  </div>
</dialog>
</template>
