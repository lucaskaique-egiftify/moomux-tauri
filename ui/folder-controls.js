import "./folder-controls.css";
import "./iphone-editing.css";
import { api, options } from "./components/FolderControls.vue";

export function folderControls({ mac, state, call, refresh, hideSurface }) {
  options.value = { mac, state, call, refresh, hideSurface };
  return function header(heading, kind, name, project) {
    if (kind === "subheader") return heading;
    const group = document.createElement("div");
    group.className = "folder-action-header";
    if (mac) group.dataset.kind = kind;
    // Mac and iPhone draw the same folder row: chevron, folder icon, name.
    if (kind === "folder") {
      const disclosure = heading.querySelector(".list-disclosure");
      const icon = document.createElement("span");
      icon.classList.add("folder-icon");
      icon.setAttribute("aria-hidden", "true");
      const label = document.createElement("span");
      label.append(...disclosure.childNodes);
      disclosure.append(icon, label);
    }
    const more = document.createElement("button");
    // A project header opens New Folder straight away, so it shows that, not a menu glyph.
    more.className = kind === "project" ? "folder-more folder-new" : "folder-more";
    more.textContent = kind === "project" ? "" : "⋯";
    more.setAttribute("aria-haspopup", "dialog");
    more.setAttribute("aria-label", kind === "project" ? "New Folder…" : `Folder actions for ${name}`);
    if (kind === "project") more.title = "New Folder…";
    more.disabled = !state().online;
    more.onclick = () => api.open(kind, name, project);
    group.oncontextmenu = event => { event.preventDefault(); more.click(); };
    group.append(heading, more);
    return group;
  };
}
