<script setup>
import { computed, ref } from "vue";
import { renderPatch } from "@afitzgerald/hunkwork-web";

// The "Show N unchanged lines" control for one gap. Expanded rows go in as
// hunkwork markup just before the button, inside the host section.
const { file, gap, host, load } = defineProps({
  file: { type: Object, required: true }, gap: { type: Object, required: true },
  host: { type: Element, required: true }, load: { type: Function, required: true },
});
const button = ref(null);
const shown = ref(0);
const busy = ref(false);
const message = ref("");
const count = computed(() => Math.min(100, gap.count - shown.value));
const isOpen = () => host.closest("dialog")?.open;

async function expand() {
  busy.value = true;
  try {
    const expansion = await load();
    if (!isOpen()) return;
    if (!expansion) {
      message.value = "Worktree no longer matches this patch.";
      return;
    }
    const n = count.value;
    const rows = Array.from({ length: n }, (_, i) => {
      const right = gap.first + shown.value + i;
      return [{ id: -right, type: "context", left: right + gap.offset, right, text: expansion.lines[right - 1] }];
    });
    button.value.insertAdjacentHTML("beforebegin", renderPatch(file, { rows, context: expansion.lines }));
    shown.value += n;
    busy.value = false;
  } catch {
    if (isOpen()) message.value = "Context unavailable.";
  }
}
</script>

<template>
  <Teleport :to="host">
    <template v-if="message">{{ message }}</template>
    <button v-else-if="shown < gap.count" ref="button" :disabled="busy" @click="expand">Show {{ count }} unchanged {{ count === 1 ? "line" : "lines" }}</button>
  </Teleport>
</template>
