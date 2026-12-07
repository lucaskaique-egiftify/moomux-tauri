import { reactive } from "vue";

// A refused action is an alert on the Mac, as in Swift (`actionError`), not a
// toast that vanishes after six seconds before the reason can be read.
// MacAlert.vue shows `macAlert.message` as a modal.
export const macAlert = reactive({ message: "" });
export const showMacAlert = message => { macAlert.message = String(message); };

// Swift outlines the Base branch field and focuses it when the core blames it.
export function installBaseBranchBlame(sheet) {
  const error = sheet.querySelector(".error");
  const field = sheet.querySelector('input[name="BaseBranch"]');
  if (!error || !field) return;
  new MutationObserver(() => {
    const blamed = error.textContent.includes("fix the base branch field");
    if (blamed) field.setAttribute("aria-invalid", "true");
    else field.removeAttribute("aria-invalid");
    if (blamed) field.focus();
  }).observe(error, { childList: true, characterData: true, subtree: true });
}
