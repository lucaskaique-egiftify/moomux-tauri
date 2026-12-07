import { store } from "./store.js";
import { version } from "../src-tauri/tauri.conf.json";

const releases = "https://api.github.com/repos/afitzgerald/moomux-tauri/releases/latest";

// Mac only. Any failure (offline, 404, odd JSON) shows nothing.
export async function checkAppUpdate() {
  try {
    const reply = await fetch(releases, { headers: { Accept: "application/vnd.github+json" } });
    const tag = reply.ok && (await reply.json())?.tag_name;
    // tools/release.sh tags the Mac release mac-vX.Y.Z and marks only it latest.
    const latest = typeof tag === "string" && /^(mac-)?v?\d{1,9}(\.\d{1,9}){1,3}$/.test(tag) ? tag.replace(/^(mac-)?v?/, "") : "";
    if (!latest || latest.localeCompare(version, "en", { numeric: true }) <= 0) return;
    // The app cannot tell a Homebrew install from a DMG one, so ReleaseNotes.vue offers both.
    store.appUpdate = { text: `Moomux update available: ${version} → ${latest}`,
      page: `https://github.com/afitzgerald/moomux-tauri/releases/tag/${encodeURIComponent(tag)}` };
  } catch { /* No notice beats a wrong one. */ }
}
