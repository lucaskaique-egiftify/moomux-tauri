import { createApp } from "vue";
import ArrowPad from "./components/ArrowPad.vue";

// The pad itself is ArrowPad.vue, mounted inside the terminal container; this adds its trigger to the keybar row.
export function installArrowPad(row, terminal, { press, repeat, stop }) {
  const trigger = document.createElement("button");
  trigger.dataset.key = "ArrowPad";
  trigger.textContent = "✥";
  trigger.setAttribute("aria-label", "Arrow Pad");
  trigger.setAttribute("aria-expanded", "false");
  row.append(trigger);
  const host = terminal.element.closest("#terminal");
  const app = createApp(ArrowPad, { host, press, repeat, stop });
  const mount = document.createElement("div");
  const pad = app.mount(mount);
  host.append(mount.firstElementChild);
  function close() {
    pad.close();
    trigger.setAttribute("aria-expanded", "false");
  }
  return {
    toggle() {
      if (pad.isOpen()) { close(); return; }
      pad.open();
      trigger.setAttribute("aria-expanded", "true");
    },
    close,
    dispose() { close(); app.unmount(); },
  };
}
