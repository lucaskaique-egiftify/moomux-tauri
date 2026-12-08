import { reactive } from "vue";

// A refused action is an alert on every client (Swift `actionError` on the Mac), not a
// toast that vanishes after six seconds before the reason can be read.
// MacAlert.vue shows `macAlert.message` as a modal.
export const macAlert = reactive({ message: "" });
export const showAlert = message => { macAlert.message = String(message); };
