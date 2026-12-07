<template>
  <aside>
    <!-- On the Mac the toolbar (MacToolbar.vue) takes these buttons into its groups and menu; elsewhere they stay put. -->
    <header :data-tauri-drag-region="macDesktop ? '' : null"><strong :hidden="desktop">Moomux</strong>
      <Teleport to=".mac-toolbar-actions" :disabled="!desktop" defer>
        <button id="new" disabled aria-label="New session" :title="desktop ? 'New session' : null">New…</button>
      </Teleport>
      <Teleport to="#mac-workspace-menu" :disabled="!desktop" defer>
        <button id="computer" aria-label="Choose computer" :title="desktop ? 'Choose computer' : null">Computer…</button>
      </Teleport>
      <!-- The detail header has the phone's copy. Declared here so the menu's DOM order is computer, Actions, Settings. -->
      <Teleport v-if="desktop" to="#mac-workspace-menu" defer>
        <button id="manage" aria-label="Actions…" title="Actions…" hidden><span class="header-label">Actions…</span><svg class="phone-glyph" aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M8 12h.1m3.9 0h.1m3.9 0h.1"/></svg></button>
      </Teleport>
    </header>
    <div class="filters">
      <input id="search" type="search" placeholder="Find a session" aria-label="Find a session" v-model="store.search">
      <Teleport to=".mac-toolbar-actions" :disabled="!desktop" defer>
        <label id="lens-control" :hidden="!(desktop || phoneClient)"><input id="folder-first" type="checkbox" :disabled="store.list.lensDisabled" :checked="store.list.lensChecked" @change="store.folderFirst = $event.target.checked"> Group by Folder</label>
      </Teleport>
      <Teleport to=".mac-toolbar-actions" :disabled="!desktop" defer>
        <label><input id="archived" type="checkbox" v-model="store.archived"> Archived Only</label>
      </Teleport>
      <Teleport v-if="desktop" to=".mac-toolbar-actions" defer>
        <span ref="refreshSlot"></span>
      </Teleport>
    </div>
    <ListState />
    <SessionList />
    <AgentUsage />
    <footer><span id="status" role="status">Connecting…</span>
      <Teleport to="#mac-workspace-menu" :disabled="!desktop" defer>
        <button id="settings" aria-haspopup="dialog" hidden>Settings…</button>
      </Teleport>
      <Teleport to="#mac-workspace-menu" :disabled="!desktop" defer>
        <button id="mac-notes-history" aria-haspopup="dialog" :hidden="!desktop" @click="openNotesHistory">What’s New</button>
      </Teleport>
      <Teleport to="#mac-workspace-menu" :disabled="!desktop" defer>
        <button id="recent-messages" type="button" aria-haspopup="dialog" hidden>Recent Messages…</button>
      </Teleport>
      <Teleport to="#mac-workspace-menu" :disabled="!desktop" defer>
        <button id="about" aria-haspopup="dialog" :hidden="!(desktop || phoneClient)" @click="store.aboutOpen = true">About…</button>
      </Teleport>
    </footer>
    <ReleaseNotes />
  </aside>
</template>

<script setup>
import { useTemplateRef, watch } from "vue";
import { mountToolbarRefresh } from "glass-controls";
import { desktop, macDesktop, phoneClient } from "../platform.js";
import { store } from "../store.js";
import { openNotesHistory } from "../release-notes.js";
import AgentUsage from "./AgentUsage.vue";
import ListState from "./ListState.vue";
import SessionList from "./SessionList.vue";
import ReleaseNotes from "./ReleaseNotes.vue";

const refreshSlot = useTemplateRef("refreshSlot");
watch(refreshSlot, slot => slot && mountToolbarRefresh(slot, {
  id: "mac-refresh", title: "Refresh", "aria-label": "Refresh", onClick: () => store.refreshWorkspace(),
}), { flush: "post" });
</script>
