<script setup>
import { onMounted, ref, shallowRef, watch } from "vue";
import { patchLines, renderPatch } from "@afitzgerald/hunkwork-web";
import { safeCurrentPath } from "../changed-files.js";
import { placeContextHosts } from "../iphone-diff-context.js";
import DiffContext from "./DiffContext.vue";

// One file's review contents: its heading, and the hunkwork rows, which are
// rendered once as markup and then left to hunkwork (search paints them).
const props = defineProps({
  file: { type: Object, required: true },
  structured: Boolean,         // false: only the file's label (older hosts)
  large: Boolean,              // show raw patch text instead of rows
  reader: Boolean,             // the continuous file page: collapsible header
  index: { type: Number, default: 0 },
  hideWhitespace: Boolean,
  openFile: Function,          // (path) => open the current file, or null
  readText: Function,          // (path) => the worktree text, or null
});
const { file } = props;
const collapsed = ref(false);
const lines = ref(null);
const contexts = shallowRef([]);
const bodyId = `diff-file-body-${props.index}`;
const label = file.currentPath && props.openFile && safeCurrentPath(file.path);
const verb = file.status === "copied" ? "Copied" : "Renamed";
const rawRows = props.large && file.patch;
const html = rawRows || !props.structured ? "" :
  (file.patch ? '<div class="diff-row diff-columns"><span>Old</span><span>New</span><span></span><span>Line</span></div>' : "") + renderPatch(file);
const visible = props.structured && file.patch ? new Set(patchLines(file.patch, true).map(line => line.id)) : null;
const whitespaceOnly = Boolean(visible) && !visible.size;

function applyWhitespace() {
  for (const el of lines.value.parentElement.querySelectorAll("[data-whitespace-only]")) el.hidden = props.hideWhitespace;
}
onMounted(() => {
  const scroll = lines.value;
  if (!scroll) return;
  scroll.diffFile = file;
  if (!visible) return;
  for (const row of scroll.querySelectorAll("[data-stream-row]")) {
    if (!visible.has(Number(row.dataset.streamRow))) row.dataset.whitespaceOnly = "";
  }
  if (whitespaceOnly) scroll.dataset.whitespaceOnly = "";
  if (safeCurrentPath(file.currentPath)) contexts.value = placeContextHosts(scroll, file, props.readText);
  applyWhitespace();
});
watch(() => props.hideWhitespace, () => lines.value && applyWhitespace());
</script>

<template>
  <section v-if="structured" class="phone-diff">
    <div class="reader-file-header">
      <h3>
        <button v-if="label" :title="`Open current file: ${file.path}`" @click="openFile(file.path)"><bdi v-if="reader">{{ file.path }}</bdi><template v-else>{{ file.path }}</template></button>
        <span v-else><bdi v-if="reader">{{ file.path }}</bdi><template v-else>{{ file.path }}</template></span>
        <small :hidden="reader && file.binary"><template v-if="reader"><span>+{{ file.additions }}</span> <span>−{{ file.deletions }}</span></template><template v-else>+{{ file.additions }} −{{ file.deletions }}</template></small>
      </h3>
      <button v-if="reader" class="reader-collapse" :aria-controls="bodyId" :aria-expanded="String(!collapsed)"
        :aria-label="`${collapsed ? 'Expand' : 'Collapse'} ${file.path}`" @click="collapsed = !collapsed"></button>
    </div>
    <div :id="reader ? bodyId : null" :data-diff-file-body="reader ? '' : null" :hidden="reader && collapsed">
      <small v-if="file.previousPath">{{ verb }} from {{ file.previousPath }}{{ file.similarity ? ` · ${file.similarity} similar` : "" }}</small>
      <pre v-if="rawRows" class="diff-file-raw" role="region" :aria-label="`Changes in ${file.path}`">{{ file.rawPatch }}</pre>
      <template v-else>
        <div ref="lines" class="diff-lines" role="region" :aria-label="`Changes in ${file.path}`" v-html="html"></div>
        <p v-if="whitespaceOnly" data-whitespace-placeholder :hidden="!hideWhitespace">Only whitespace changed</p>
        <DiffContext v-for="c in contexts" :key="c.gap.before" :file="file" :gap="c.gap" :host="c.host" :load="c.load" />
      </template>
    </div>
  </section>
  <template v-else>
    <button v-if="label" :title="`Open current file: ${file.path}`" @click="openFile(file.path)">{{ file.path }}</button>
    <span v-else>{{ file.path }}</span>
  </template>
</template>
