// Reduce transparency: swaps the glass chrome for solid surfaces (data-chrome="solid", see
// glass-controls/tokens.css). A per-device preference; the phone and Mac settings both call it.
const key = "moomux.solidChrome";

export function getSolidChrome() {
  try { return localStorage.getItem(key) === "true"; } catch { return false; }
}

export function applySolidChrome(on = getSolidChrome()) {
  if (on) document.documentElement.dataset.chrome = "solid";
  else delete document.documentElement.dataset.chrome;
}

export function setSolidChrome(on) {
  try { localStorage.setItem(key, String(on)); } catch { /* Private mode: applies for this run only. */ }
  applySolidChrome(on);
}

// Imported first by main.js, so the first render already has the chosen look.
applySolidChrome();
