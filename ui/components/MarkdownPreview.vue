<script setup>
import { onBeforeUnmount, onMounted, ref } from "vue";
import { renderComparison } from "@afitzgerald/hunkwork-web";
import { mountMarkdownDiagrams, renderSafeMarkdown } from "../iphone-markdown.js";
import { safeCurrentPath } from "../changed-files.js";

// The rendered, before-and-after view of a Markdown file. Hunkwork renders
// the comparison; each side's text arrives later and replaces its own pane.
const { file, commit, readBase, readWorktree } = defineProps({
  file: { type: Object, required: true }, commit: String,
  readBase: Function, readWorktree: Function,
});
const emit = defineEmits(["close"]);
const dialog = ref(null);
const comparison = ref(null);
const disposers = [];
const pinned = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/i.test(commit || "");
const options = { path: file.path, kind: "markdown", renderMarkdown: renderSafeMarkdown,
  before: { ref: pinned ? commit.slice(0, 12) : "", missing: "Loading…" },
  after: { ref: "Working tree", missing: "Loading…" } };

async function side(key, unavailable, read) {
  const target = options[key];
  try {
    if (unavailable) target.missing = unavailable;
    else {
      const text = await read();
      if (text == null) target.missing = "File not present at this commit.";
      else Object.assign(target, { status: "ready", text });
    }
  } catch (error) {
    target.missing = `Revision unavailable: ${error.message || error}`;
  }
  if (!dialog.value?.open) return;
  // Refresh just this pane; a late reply must not restart the other's diagrams.
  const template = document.createElement("template");
  template.innerHTML = renderComparison({ ...options, [key === "before" ? "after" : "before"]: null });
  const selector = `.file-preview-pane.${key}`;
  const pane = template.content.querySelector(selector);
  comparison.value.querySelector(selector).replaceWith(pane);
  disposers.push(mountMarkdownDiagrams(pane));
}
function dispose() { disposers.splice(0).forEach(fn => fn()); }
onMounted(() => {
  comparison.value.innerHTML = renderComparison(options);
  dialog.value.showModal();
  const old = file.previousPath || file.path;
  side("before",
    file.addedFile ? "Added file" : !pinned ? "Base commit unavailable" : !safeCurrentPath(old) ? "Invalid base path" : "",
    () => readBase(old, commit));
  side("after", !file.currentPath ? "Deleted file" : !readWorktree || !safeCurrentPath(file.currentPath) ? "Worktree unavailable" : "",
    () => readWorktree(file.currentPath));
});
onBeforeUnmount(dispose);
</script>

<template>
  <Teleport to="body">
    <dialog ref="dialog" class="markdown-revisions" :aria-label="file.path" @close="dispose(); emit('close')">
      <h2>{{ file.path }}</h2>
      <button @click="dialog.close()">‹ Changes</button>
      <div ref="comparison"></div>
    </dialog>
  </Teleport>
</template>
