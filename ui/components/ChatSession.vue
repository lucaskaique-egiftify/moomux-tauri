<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef } from "vue";
import { createFeed } from "../chat-feed.js";
import ChatFoot from "./ChatFoot.vue";
import ChatItem from "./ChatItem.vue";

// One session's chat: the core's conversation as messages that scroll in their own area, and the
// composer below them. ChatView.vue mounts it for store.chat and unmounts it to close the chat, which
// ends the conversation stream.
const props = defineProps({ chat: { type: Object, required: true } });
const { host, id, root, invoke, Channel } = props.chat;
const OLD_CORE = 'unknown method "Conversation"';
const feed = createFeed(root);
const status = ref("");
const running = computed(() => `${feed.shells.size} shell${feed.shells.size === 1 ? "" : "s"} running: ${[...feed.shells.values()].join(", ")}`);
const scroll = useTemplateRef("scroll");
const foot = useTemplateRef("foot");
let live = true, retry, fit;

// Keep the last message in view while the area shrinks: the keyboard, a menu, a longer message.
// A scroll seen after the area shrank, before the observer, says nothing about the reader.
let pinned = true, height = 0;
const atBottom = () => scroll.value.scrollHeight - scroll.value.scrollTop - scroll.value.clientHeight < 40;
const onScroll = () => { if (scroll.value.clientHeight === height) pinned = atBottom(); };

async function apply(frame) {
  const wasAtBottom = atBottom();
  status.value = "";
  feed.apply(frame);
  await nextTick();
  if (frame.reset || wasAtBottom) scroll.value.scrollTop = scroll.value.scrollHeight;
}
function connect() {
  const frames = new Channel();
  frames.onmessage = frame => { if (live) apply(frame); };
  invoke("conversation", { host, id, frames }).then(() => {}, error => {
    if (!live) return;
    const text = String(error);
    if (text.includes(OLD_CORE)) { status.value = "Chat needs a newer moomux on this computer."; return; }
    status.value = text;
    // A fixed 2 s retry like watch; back off if a refusing core gets hammered.
    retry = setTimeout(connect, 2000);
  });
}

defineExpose({ focus: () => foot.value.focus() });

onMounted(() => {
  fit = new ResizeObserver(() => {
    height = scroll.value.clientHeight;
    if (pinned) scroll.value.scrollTop = scroll.value.scrollHeight;
  });
  fit.observe(scroll.value);
  connect();
});
onBeforeUnmount(() => {
  live = false;
  clearTimeout(retry);
  fit?.disconnect();
  invoke("conversation_stop").catch(() => {});
});
</script>

<template>
  <div ref="scroll" class="chat-scroll" @scroll="onScroll">
    <p class="chat-status" role="status">{{ status }}</p>
    <div class="chat-list" role="log"><ChatItem v-for="node in feed.list" :key="node.key" :node="node" :chat="chat" /></div>
    <p class="chat-running" :hidden="!feed.shells.size">{{ running }}</p>
  </div>
  <ChatFoot ref="foot" :chat="chat" />
</template>
