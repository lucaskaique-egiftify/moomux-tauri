import { nextTick } from "vue";
import { store } from "./store.js";

// Android draws its own unstyled dialog for every <select>. Show the app's
// drawer instead: the picker's name, group headers, and a checkmark on the
// current choice. Picking dispatches the same input/change events a native
// select would, so the code that owns each select needs no changes.
export function installAndroidSelectSheets() {
  const sheet = document.getElementById("select-sheet");
  const pickable = target => {
    const select = target.closest?.("select");
    return select && !select.disabled && !select.multiple ? select : null;
  };
  // aria-label, then aria-labelledby, then the wrapping label minus the select (its text includes every option).
  function nameOf(select) {
    const labelled = select.getAttribute("aria-labelledby");
    const own = select.labels?.[0] && [...select.labels[0].childNodes]
      .filter(node => node !== select && !node.contains?.(select)).map(node => node.textContent).join("").trim();
    return select.getAttribute("aria-label") || (labelled && document.getElementById(labelled)?.textContent.trim()) || own || select.name || "Choose";
  }
  function choice(select, option) {
    return { label: option.textContent, selected: option.selected, disabled: option.disabled, pick() {
      if (select.value === option.value) return;
      select.value = option.value;
      select.dispatchEvent(new Event("input", { bubbles: true }));
      select.dispatchEvent(new Event("change", { bubbles: true }));
    } };
  }
  async function open(select) {
    const groups = [];
    let loose = null;
    for (const child of select.children) {
      // A required select's empty "choose one" option is a prompt, not a choice.
      if (child.hidden || (select.required && child.tagName === "OPTION" && !child.value)) continue;
      if (child.tagName === "OPTGROUP") {
        const options = [...child.children].filter(o => !o.hidden);
        if (options.length) groups.push({ label: child.label, choices: options.map(o => choice(select, o)) });
        loose = null;
      } else {
        if (!loose) groups.push(loose = { label: "", choices: [] });
        loose.choices.push(choice(select, child));
      }
    }
    store.selectSheet = { title: nameOf(select), groups };
    await nextTick();
    sheet.showModal();
    sheet.querySelector("[aria-pressed=true]")?.scrollIntoView({ block: "center" });
  }
  // The native popup opens on the press; cancel it there and open the sheet on the tap.
  document.addEventListener("mousedown", e => { if (pickable(e.target)) e.preventDefault(); }, true);
  document.addEventListener("click", e => {
    const select = pickable(e.target);
    if (!select) return;
    e.preventDefault();
    open(select);
  }, true);
  // Keyboard users keep the select's own behaviour; Space/Enter opens the sheet too.
  document.addEventListener("keydown", e => {
    const select = pickable(e.target);
    if (!select || (e.key !== " " && e.key !== "Enter")) return;
    e.preventDefault();
    open(select);
  }, true);
}
