<template>
  <div class="terminal-keybar" role="group" aria-label="Terminal keys">
    <button v-for="[key, label, text] in keys" :key="key" :data-key="key" :aria-label="`Send ${label}`">{{ text }}</button>
  </div>
</template>

<script setup>
// installKeybar mounts one bar per terminal and wires the key handling onto it.
const keys = [["Escape", "Escape", "Esc"], ["Tab", "Tab", "Tab"], ["ArrowLeft", "Arrow Left", "←"], ["ArrowDown", "Arrow Down", "↓"],
  ["ArrowUp", "Arrow Up", "↑"], ["ArrowRight", "Arrow Right", "→"], ["Backspace", "Backspace", "⌫"]];
</script>
