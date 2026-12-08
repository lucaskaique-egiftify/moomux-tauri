<script setup>
import { computed, onBeforeUnmount, onMounted, useTemplateRef } from "vue";
import { mountMarkdownDiagrams } from "../iphone-markdown.js";
import { copyText } from "../clipboard.js";

// Claude's Markdown, as the safe markup renderSafeMarkdown serializes (iphone-markdown.js builds only
// allowlisted nodes). The markup is set whole; after it is in, each code block gets a Copy button and
// each mermaid fence its diagram. The buttons answer one click listener on the message.
const props = defineProps({ html: String, diagrams: Boolean, cut: Boolean, onTerminal: Function });
const el = useTemplateRef("el");
const markup = computed(() => props.cut
  ? `${props.html}<p class="chat-cut">Shortened. Open in terminal for all of it. <button type="button" class="chat-open-terminal">Open in terminal</button></p>`
  : props.html);

// A Copy button on each code block. It copies the fence's text as written,
// without the newline before the closing fence.
function copyButtons() {
  for (const pre of el.value.querySelectorAll("pre:not([data-mermaid-fence])")) {
    const box = document.createElement("div");
    box.className = "chat-code";
    const b = document.createElement("button");
    b.className = "chat-copy";
    b.type = "button";
    b.textContent = "Copy";
    pre.replaceWith(box);
    box.append(pre, b);
  }
}
const resets = new WeakMap();
async function copy(b) {
  try { await copyText(b.previousElementSibling.textContent.replace(/\n$/, "")); b.textContent = "Copied"; }
  catch { b.textContent = "Couldn’t copy"; }
  clearTimeout(resets.get(b));
  resets.set(b, setTimeout(() => { b.textContent = "Copy"; }, 1500));
}
function click(event) {
  const copying = event.target.closest(".chat-copy");
  if (copying) copy(copying);
  else if (event.target.closest(".chat-open-terminal")) props.onTerminal?.();
}

let dispose = () => {};
onMounted(() => {
  copyButtons();
  if (props.diagrams) dispose = mountMarkdownDiagrams(el.value);
});
onBeforeUnmount(() => dispose());
</script>

<template><div ref="el" class="chat-msg assistant" @click="click" v-html="markup"></div></template>
