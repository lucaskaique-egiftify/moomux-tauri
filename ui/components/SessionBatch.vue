<template>
<section :class="view.phone ? 'phone-selection-bar' : 'mac-batch'" aria-label="Selected session actions" :hidden="!view.active">
  <strong role="status" :class="view.phone ? 'selection-count' : null">{{ view.count }}</strong>
  <button type="button" :disabled="view.finishedDisabled" :title="view.finishedTitle" @click="on.finished">{{ view.phone ? "Merged or Closed" : "Select merged or closed" }}</button>
  <div :class="view.phone ? null : 'mac-batch-actions'">
    <button v-for="button in view.buttons" :key="button.kind" :data-action="button.kind" :title="button.title" :disabled="button.disabled" @click="on.begin(button.kind)">{{ button.label }}</button>
  </div>
</section>
<dialog class="mac-batch-confirm mac-compact-dialog" data-action="File" aria-labelledby="mac-batch-title" @cancel="on.dialogCancel" @close="on.dialogClose">
  <h2 id="mac-batch-title">{{ view.title }}</h2><p>Choose a destination.</p><ul><li v-for="(item, i) in view.items" :key="i">{{ item }}</li></ul>
  <label>Folder <select v-model="view.folder"><option value="">None (top level)</option><option v-for="name in view.folders" :key="name" :value="name">{{ name }}</option></select></label><p role="alert">{{ view.error }}</p>
  <div class="buttons"><button autofocus :disabled="view.cancelDisabled" @click="on.cancel">Cancel</button><button :disabled="view.confirmDisabled" @click="on.confirm">File</button></div>
</dialog>
<dialog class="batch-delete-shell"></dialog>
</template>

<script setup>
defineProps({ view: Object, on: Object });
</script>
