<script setup>
import { computed, nextTick, ref, shallowRef, watch } from "vue";
import { createDiffSearch } from "@afitzgerald/hunkwork-web";
import { store } from "../store.js";
import { diffModel, installDiffPinch } from "../iphone-diff.js";
import DiffFile from "./DiffFile.vue";
import MarkdownPreview from "./MarkdownPreview.vue";

// The Changes sheet. forms.js hands it a request through `store.diff`:
// { name, result, reload(), notice(text), show(), inspectFiles, desktop, openFile, readText, readBase }.
// `route` is null without file navigation, "" before the list is ready, then
// "list" (the ordered files) or "page" (every file in one scrolling page).
const dialog = ref(null);
const heading = ref(null);
const back = ref(null);
const more = ref(null);
const menu = ref(null);
const page = ref(null);
const input = ref(null);
const openBtn = ref(null);
const closeBtn = ref(null);
const model = shallowRef({ summary: "", raw: "", rawHidden: false, structured: false, large: false, groups: [],
  listing: undefined, truncation: "", originalPatch: "" });
const source = shallowRef({});
const route = ref(null);
const pageRendered = ref(false);   // the page's rows render when the page is first opened
const selected = ref(null);        // the path of the file the page shows
const preview = shallowRef(null);
const refreshing = ref(false);
const hideWhitespace = ref(false);
const hasCode = ref(false);
const findOpen = ref(false);
const findAvailable = ref(false);
const query = ref("");
const findStatus = ref("");
const canStep = ref(false);
let listTop = 0, origin, generation = 0, commit, search, regions = [], anchorPath, findInvoker;

const enhanced = computed(() => Boolean(source.value.inspectFiles || source.value.desktop));
const entries = computed(() => (model.value.listing ?? []).flatMap(group => group.entries));
const current = computed(() => entries.value.find(entry => entry.file.path === selected.value));
const title = computed(() => route.value === "list" ? source.value.name :
  route.value === "page" && selected.value ? selected.value.split("/").at(-1) : "Changes");
const lazy = computed(() => model.value.structured && source.value.inspectFiles);
const fileName = file => file.path.split("/").at(-1);
const location = file => file.previousPath ? `${file.status === "copied" ? "Copied" : "Renamed"} from ${file.previousPath}`
  : file.path.split("/").slice(0, -1).join("/");

const reviewTop = () => route.value === "page" ? heading.value.getBoundingClientRect().bottom
  : dialog.value.getBoundingClientRect().top;

function finishMenuAction() {
  menu.value.hidePopover();
  more.value.focus({ preventScroll: true });
}
watch(route, view => {
  if (view !== "page" && menu.value?.matches(":popover-open")) menu.value.hidePopover();
});

async function jump(entry) {
  if (route.value === "list") {
    listTop = dialog.value.scrollTop;
    origin = entry.file.path;
  }
  route.value = "page";
  pageRendered.value = true;
  selected.value = entry.file.path;
  await nextTick();
  refreshFilters();
  back.value.focus({ preventScroll: true });
  dialog.value.scrollTop += entry.row.getBoundingClientRect().top - reviewTop();
}
async function showList() {
  route.value = "list";
  await nextTick();
  dialog.value.scrollTop = listTop;
  (entries.value.find(e => e.file.path === origin) ?? entries.value[0])?.open.focus({ preventScroll: true });
}
function onScroll() {
  if (route.value !== "page") return;
  const top = reviewTop();
  const entry = entries.value.find(e => e.row.getBoundingClientRect().bottom > top + 1);
  if (entry) selected.value = entry.file.path;
}
function onCancel(event) {
  if (!source.value.inspectFiles) return;
  event.preventDefault();
  if (route.value === "page") showList();
  else closeBtn.value.click();
}
function openPreview(entry) {
  preview.value = { file: entry.file, commit };
}

async function setModel(result) {
  commit = result.commit;
  const reading = route.value === "page";
  const { inspectFiles, desktop } = source.value;
  const next = diffModel(result, { inspect: enhanced.value, phoneList: inspectFiles });
  if (enhanced.value && result.ok) installDiffPinch(page.value);
  model.value = next;
  pageRendered.value = false;
  if (!inspectFiles) return;
  const list = entries.value;
  if (!list.length) route.value = next.listing ? "list" : "";
  else if (reading) await jump(list.find(e => e.file.path === selected.value) ?? list[0]);
  else route.value = "list";
}

// Worktree-wide find. Hunkwork searches and paints the rows; this holds the bar's state.
async function paint(scroll = false) {
  const summary = search.summary();
  findStatus.value = summary === "No results" ? "No matches" : summary;
  canStep.value = Boolean(summary) && summary !== "No results";
  for (const region of regions) search.paint(region, region.diffFile.path);
  const active = dialog.value.querySelector(".current-match");
  if (!active) return;
  anchorPath = active.closest("[data-review-path]").dataset.reviewPath;
  if (!scroll) return;
  const collapsed = active.closest("[data-diff-file-body][hidden]");
  if (collapsed) {
    collapsed.previousElementSibling.querySelector(".reader-collapse").click();
    await nextTick();
  }
  active.scrollIntoView({ block: "center", inline: "nearest" });
}
function updateFind() {
  search.setQuery(query.value);
  search.update(regions.map(region => region.diffFile), hideWhitespace.value);
  return paint();
}
async function step(delta) {
  search.step(anchorPath, delta);
  await paint(true);
  input.value.focus({ preventScroll: true });
}
async function showFind(invoker) {
  findInvoker = invoker;
  findOpen.value = true;
  await nextTick();
  input.value.focus({ preventScroll: true });
}
function findFromMenu() {
  menu.value.hidePopover();
  showFind(more.value);
}
async function closeFind() {
  query.value = "";
  updateFind();
  findOpen.value = false;
  await nextTick();
  (findInvoker.hidden ? openBtn.value : findInvoker).focus({ preventScroll: true });
}
function onFindInput(event) {
  query.value = event.target.value;
  updateFind();
  const top = reviewTop();
  const file = Array.from(dialog.value.querySelectorAll("[data-review-path]")).find(row => row.getBoundingClientRect().bottom > top);
  anchorPath = file?.dataset.reviewPath;
  if (file?.querySelector(".diff-match")) step(1);
}
function onFindKey(event) {
  if (event.isComposing) return;
  if (event.key === "Enter") { event.preventDefault(); step(event.shiftKey ? -1 : 1); }
  else if (event.key === "Escape") { event.preventDefault(); closeFind(); }
}
// Run after the rows change: what can be searched, and the whitespace control's availability.
function refreshFilters() {
  if (!enhanced.value) return;
  hasCode.value = Boolean(dialog.value.querySelector(".diff-lines .diff-code"));
  regions = Array.from(dialog.value.querySelectorAll(".diff-lines"));
  findAvailable.value = regions.some(region => region.diffFile.patch);
  if (!findAvailable.value) { findOpen.value = false; query.value = ""; }
  updateFind();
  if (query.value && !dialog.value.querySelector(".current-match")) {
    search.step(anchorPath, 1);
    paint();
  }
}
async function onWhitespace(event) {
  hideWhitespace.value = event.target.checked;
  localStorage.setItem("hidesWhitespaceChanges", String(hideWhitespace.value));
  await nextTick();
  refreshFilters();
}

async function reload() {
  const gen = generation, { reload: read, notice } = source.value;
  refreshing.value = true;
  try {
    const updated = await read();
    if (!dialog.value.open || gen !== generation) return;
    const top = reviewTop();
    const attribute = route.value === "list" ? "data-list-path" : "data-review-path";
    const anchor = Array.from(dialog.value.querySelectorAll(`[${attribute}]`))
      .find(row => row.getBoundingClientRect().bottom > top);
    const offset = anchor?.getBoundingClientRect().top;
    const scroll = dialog.value.scrollTop;
    await setModel(updated);
    await nextTick();
    refreshFilters();
    if (anchor) {
      const same = dialog.value.querySelector(`[${attribute}="${CSS.escape(anchor.getAttribute(attribute))}"]`);
      if (same?.getClientRects().length) dialog.value.scrollTop += same.getBoundingClientRect().top - offset;
    } else dialog.value.scrollTop = scroll;
  } catch (error) {
    if (dialog.value.open && gen === generation) notice(`Could not refresh changes: ${error}`);
  } finally {
    if (gen === generation) refreshing.value = false;
  }
}

watch(() => store.diff, async request => {
  if (!request) return;
  store.diff = null;
  generation++;
  source.value = request;
  route.value = null;
  selected.value = null;
  preview.value = null;
  origin = undefined;
  listTop = 0;
  refreshing.value = false;
  findInvoker = openBtn.value;
  findOpen.value = false;
  query.value = "";
  search = createDiffSearch();
  hideWhitespace.value = localStorage.getItem("hidesWhitespaceChanges") === "true";
  await setModel(request.result);
  await nextTick();
  refreshFilters();
  request.show();
});
</script>

<template>
  <dialog id="diff-sheet" ref="dialog" class="mac-compact-dialog" aria-label="Changes" :data-diff-route="route"
    @scroll="onScroll" @cancel="onCancel">
    <header id="diff-heading" ref="heading">
      <button id="diff-back" ref="back" :hidden="!route" :aria-label="route === 'list' ? 'Back from changes' : 'Back to changed files'"
        @click="route === 'list' ? closeBtn.click() : showList()">{{ route === "list" ? "‹ Back" : "‹ Changes" }}</button>
      <h2 id="diff-title">{{ title }}</h2>
      <button id="diff-reader-more" ref="more" type="button" aria-label="More" popovertarget="diff-reader-menu" :hidden="route !== 'page'">⋯</button>
      <div id="diff-reader-menu" ref="menu" popover role="group" aria-label="File review options" @change="finishMenuAction">
        <button id="diff-reader-markdown" type="button" :hidden="!current?.preview"
          @click="finishMenuAction(); openPreview(current)">Show Rendered, Before and After</button>
        <button id="diff-reader-find" type="button" :disabled="!findAvailable" @click="findFromMenu">Find</button>
        <label v-if="route === 'page'"><input type="checkbox" id="diff-whitespace" :checked="hideWhitespace" :disabled="!hasCode" @change="onWhitespace"> Hide Whitespace Changes</label>
      </div>
    </header>
    <p id="diff-summary">{{ model.summary }}</p>
    <div id="diff-list" :hidden="route !== 'list'">
      <section v-for="group in model.listing ?? []" :key="group.title" :aria-label="group.title">
        <h3>{{ group.title }}</h3>
        <div v-for="entry in group.entries" :key="entry.id" :data-list-path="entry.file.path">
          <button :ref="el => { entry.open = el }" data-open-diff :aria-label="`Show diff for ${entry.file.path}`" @click="jump(entry)">
            <strong>{{ fileName(entry.file) }}</strong>
            <span class="diff-list-counts"><template v-if="entry.file.binary">binary</template><template v-else><span class="diff-list-added">+{{ entry.file.additions }}</span> <span class="diff-list-removed">−{{ entry.file.deletions }}</span></template></span>
            <small><bdi v-if="location(entry.file)">{{ location(entry.file) }}</bdi></small>
          </button>
        </div>
        <p v-if="!group.entries.length && group.empty">{{ group.empty }}</p>
      </section>
    </div>
    <div id="changed-files" ref="page" role="group" aria-label="Current files" :hidden="route === 'list'">
      <section v-for="group in model.groups" :key="group.title" :aria-label="group.title">
        <h3>{{ group.title }}</h3>
        <div v-for="(entry, i) in group.entries" :key="entry.id" :ref="el => { entry.row = el }" :data-review-path="entry.file.path"
          :class="{ 'reader-current': selected === entry.file.path }">
          <DiffFile v-if="!lazy || pageRendered" :file="entry.file" :structured="model.structured" :large="model.large"
            :reader="lazy && pageRendered" :index="entry.index" :hide-whitespace="hideWhitespace"
            :open-file="source.openFile" :read-text="source.readText" />
          <button v-if="entry.preview" @click="openPreview(entry)">Preview Markdown</button>
          <div v-if="lazy && pageRendered" class="reader-stepper">
            <button class="reader-previous" aria-label="Previous file" :disabled="entry.index === 0" @click="jump(entries[entry.index - 1])"></button>
            <span>{{ entry.index + 1 }} of {{ entries.length }}</span>
            <button class="reader-next" aria-label="Next file" :disabled="entry.index === entries.length - 1" @click="jump(entries[entry.index + 1])"></button>
          </div>
        </div>
        <p v-if="!group.entries.length">{{ group.empty }}</p>
      </section>
      <details v-if="model.originalPatch" data-original-patch><summary>Original Git patch</summary><pre>{{ model.originalPatch }}</pre></details>
    </div>
    <p v-if="source.inspectFiles" class="diff-truncation" :hidden="route === 'page' || !model.truncation">{{ model.truncation }}</p>
    <pre id="patch" :hidden="model.rawHidden">{{ model.raw }}</pre>
    <div class="diff-actions">
      <div class="diff-find" :hidden="!findOpen">
        <input ref="input" type="search" aria-label="Find in changes" placeholder="Find in changes" autocapitalize="none" spellcheck="false"
          :value="query" @input="onFindInput" @keydown="onFindKey">
        <div class="diff-find-steps">
          <button aria-label="Previous Match" :disabled="!canStep" @click="step(-1)">↑</button><output aria-live="polite">{{ findStatus }}</output><button aria-label="Next Match" :disabled="!canStep" @click="step(1)">↓</button>
          <button aria-label="Close find" @click="closeFind">Done</button>
        </div>
      </div>
      <label v-if="route !== 'page'" :hidden="!hasCode"><input type="checkbox" id="diff-whitespace" :checked="hideWhitespace" :disabled="!hasCode" @change="onWhitespace"> Hide Whitespace Changes</label>
      <button id="diff-find-open" ref="openBtn" aria-label="Find" :hidden="!findAvailable || findOpen" @click="showFind(openBtn)">Find</button> <button id="diff-refresh" :hidden="!enhanced" :disabled="refreshing" @click="reload">Refresh Changes</button> <button ref="closeBtn" data-close>{{ route === "page" ? "Done" : "Close" }}</button>
    </div>
    <MarkdownPreview v-if="preview" :file="preview.file" :commit="preview.commit" :read-base="source.readBase"
      :read-worktree="source.readText" @close="preview = null" />
  </dialog>
</template>
