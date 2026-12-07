<template>
  <nav id="sessions" aria-label="Sessions">
    <Wrap :tag="list.wrap && 'div'" :bind="{ class: ['phone-list-groups', { 'folder-first': list.folderFirst }] }">
      <template v-for="group in groups" :key="group.key">
        <ListHeading tag="h2" :kind="group.kind" :name="group.name" project="" :folded="group.folded"
          :count="group.sessions.length" :emoji="group.kind === 'project' ? list.emoji[group.name] : ''" />
        <template v-if="!group.folded">
          <template v-for="block in group.blocks" :key="block.key">
            <Wrap :tag="block.subgroup && 'div'"
              :bind="{ class: ['session-folder', { 'in-folder': group.kind === 'folder' }], role: 'group', 'aria-label': block.subgroup }">
              <ListHeading v-if="block.subgroup" tag="h3" :kind="group.subkind" :name="block.subgroup" :project="group.name"
                :folded="block.folded" :count="group.subgroups[block.subgroup].count"
                :emoji="list.folderFirst ? list.emoji[block.subgroup] : ''" />
              <template v-if="!block.folded">
                <SessionRow v-for="row in block.rows" :key="row.id" :row="row"
                  :in-folder="group.kind === 'folder' || (!!block.subgroup && group.subkind === 'folder')" />
              </template>
            </Wrap>
          </template>
        </template>
      </template>
    </Wrap>
  </nav>
</template>

<script setup>
import { computed, onMounted, onUpdated } from "vue";
import { store } from "../store.js";
import ListHeading from "./ListHeading.vue";
import SessionRow from "./SessionRow.vue";
import Wrap from "./Wrap.js";

const list = computed(() => store.list);
// Headings and runs may repeat a name, so keys carry an occurrence count.
const groups = computed(() => {
  const seen = new Map();
  const unique = key => { const n = seen.get(key) ?? 0; seen.set(key, n + 1); return `${key}\0${n}`; };
  return list.value.groups.map(group => {
    const blocks = [];
    for (const row of group.sessions) {
      // Keep separate runs separate: gathering all members would move rows.
      if (blocks.at(-1)?.subgroup === row.subgroup) blocks.at(-1).rows.push(row);
      else blocks.push({ subgroup: row.subgroup, rows: [row], key: unique(`${group.kind}\0${group.name}\0${row.subgroup}`),
        folded: !!row.subgroup && !!group.subgroups[row.subgroup]?.folded });
    }
    return { ...group, blocks, key: unique(`${group.kind}\0${group.name}`) };
  });
});
// Menus, batch selection and Mac commands find rows by DOM query, so they refresh after each render.
onMounted(() => store.listRendered?.());
onUpdated(() => store.listRendered?.());
</script>
