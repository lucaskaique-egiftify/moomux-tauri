<script setup>
import { ref, watch } from "vue";
import { store } from "../store.js";
import { macAlert } from "../refusals.js";

const dialog = ref();
// A message while the alert is open only replaces its text.
watch(() => macAlert.message, message => {
  if (!message || dialog.value.open) return;
  store.pane?.hide?.(true);
  dialog.value.showModal();
}, { flush: "sync" });
function closed() {
  // A native dialog queues its close event. It may already have reopened with a new message.
  if (dialog.value.open) return;
  macAlert.message = "";
  if (!document.querySelector("dialog[open]")) store.pane?.hide?.(false);
}
</script>

<template>
<dialog ref="dialog" class="mac-compact-dialog refusal-alert" role="alertdialog" aria-labelledby="mac-alert-title" @close="closed">
  <h2 id="mac-alert-title">Something went wrong</h2>
  <p>{{ macAlert.message }}</p>
  <form method="dialog" class="buttons"><button autofocus>OK</button></form>
</dialog>
</template>
