// Which client this page runs in. App.vue reads it while rendering, before app.js runs.
export const desktop = !!window.moomuxDesktop;
export const macDesktop = desktop && /\bMacintosh\b/.test(navigator.userAgent);
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
export const android = !desktop && /\bAndroid\b/i.test(navigator.userAgent);
export const phoneClient = (ios && !desktop) || android;
// The iPhone and Android list has its own toolbar (Sidebar.vue); an iPad keeps the sidebar.
export const phoneListToolbar = android || (ios && !desktop && /iPhone|iPod/.test(navigator.userAgent));
