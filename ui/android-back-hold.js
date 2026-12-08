// The native Android Back interceptor is one switch. Each menu or confirmation holds it while it is open,
// and it turns off only when the last holder lets go.
let held = 0;
export function holdAndroidBack() {
  const bridge = window.moomuxAndroidRowMenuBack;
  if (!bridge) return () => {};
  held++;
  bridge.postMessage("open");
  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (!--held) bridge.postMessage("close");
  };
}
// The native handler disarms itself on each press: arm it again while anything still holds it.
export const rearmAndroidBack = () => { if (held) window.moomuxAndroidRowMenuBack.postMessage("open"); };
