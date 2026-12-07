<script setup>
import DrawerGrabber from "../components/DrawerGrabber.vue";
import { onBeforeUnmount, ref } from "vue";

const { getPane } = defineProps({ getPane: { type: Function, required: true } });
const dialog = ref(null);
const historyOpen = ref(false);
const toast = ref("");
const nativeNotice = ref(false);
const key = "moomuxRecentMessages";
const limit = 50;
const clock = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit", second: "2-digit" });
const history = ref([]);
try {
  const saved = JSON.parse(sessionStorage.getItem(key));
  if (Array.isArray(saved)) history.value = saved.filter(entry => entry &&
    typeof entry.message === "string" && Number.isFinite(Date.parse(entry.time))).slice(0, limit);
} catch { /* History still works for the current page if storage is unavailable. */ }

let timeout, noticePane;
function syncPane() {
  nativeNotice.value = !!noticePane?.showNotice && noticePane === getPane();
}
function hideToast() {
  toast.value = "";
  noticePane?.showNotice?.("");
  noticePane = null;
  syncPane();
}
function show(message, { pending = false } = {}) {
  clearTimeout(timeout);
  hideToast();
  if (!message) return;
  message = String(message);
  toast.value = message;
  noticePane = getPane();
  noticePane?.showNotice?.(message);
  syncPane();
  if (pending) return;
  history.value.unshift({ time: new Date().toISOString(), message });
  if (history.value.length > limit) history.value.pop();
  try { sessionStorage.setItem(key, JSON.stringify(history.value)); }
  catch { /* Keep the in-memory history if storage is unavailable. */ }
  timeout = setTimeout(hideToast, 6000);
}

function open() {
  if (document.querySelector("dialog[open]")) return;
  getPane()?.hide(true);
  dialog.value.showModal();
  historyOpen.value = true;
}
function close() {
  // A native dialog queues its close event. It may already have reopened.
  if (dialog.value?.open) return;
  historyOpen.value = false;
  if (dialog.value && !document.querySelector("dialog[open]")) getPane()?.hide(false);
}
onBeforeUnmount(() => {
  clearTimeout(timeout);
  hideToast();
  if (dialog.value.open) {
    dialog.value.close();
    close();
  }
});
defineExpose({ show, open, syncPane });
</script>

<template>
  <output id="notice" role="status" :hidden="!toast" :data-native-notice="nativeNotice ? '' : null">{{ toast }}</output>
  <dialog id="notice-history" ref="dialog" class="mac-compact-dialog" aria-labelledby="notice-history-title" @close="close">
    <DrawerGrabber />
    <h2 id="notice-history-title">Recent Messages</h2>
    <template v-if="historyOpen">
      <p v-if="!history.length" class="notice-history-empty">No messages yet.</p>
      <ol v-else aria-label="Messages">
        <li v-for="{ time, message } in history">
          <time :datetime="time">{{ clock.format(new Date(time)) }}</time>
          <p>{{ message }}</p>
        </li>
      </ol>
    </template>
    <form method="dialog" class="buttons"><button autofocus data-close>Done</button></form>
  </dialog>
</template>
