<script setup>
import { store } from "../store.js";
</script>

<template>
  <dialog id="file-sheet" class="mac-compact-dialog" aria-labelledby="file-title">
    <button id="file-back" data-close>{{ store.file.back }}</button>
    <h2 id="file-title">{{ store.file.title }}</h2>
    <p id="file-status" role="status">{{ store.file.status }}</p>
    <pre id="file-content">{{ store.file.content }}</pre>
  </dialog>
</template>
