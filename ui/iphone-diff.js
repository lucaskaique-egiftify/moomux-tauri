import { fileOrder } from "@afitzgerald/hunkwork-web";
import { patchPaths, unifiedFiles } from "./changed-files.js";

// Older hosts return only Git's raw patch. Validate it before hiding the raw
// text, then hand the same hunks-only contract to the Hunkwork renderer.
function legacyFile(file) {
  const start = file.patch.search(/^@@ /m);
  const { hunks, ...metadata } = file;
  return { ...metadata, status: file.status ?? (file.addedFile ? "added" : !file.currentPath ? "removed" : "modified"),
    additions: file.added, deletions: file.removed, patch: start < 0 ? "" : file.patch.slice(start),
    rawPatch: file.patch };
}

// The patch's code size, written by a pinch. Swift keeps it as diffCodeSize (default 12).
const codeSizeKey = "diffCodeSize";
const clampCode = size => Math.min(28, Math.max(8, Math.round(size)));
export function savedDiffCodeSize() {
  const value = localStorage.getItem(codeSizeKey);
  return value?.trim() && Number.isFinite(Number(value)) ? clampCode(Number(value)) : 12;
}
const pinchable = new WeakSet();
export function installDiffPinch(container) {
  if (pinchable.has(container)) return;
  pinchable.add(container);
  let size = savedDiffCodeSize(), pinch;
  const apply = next => {
    size = clampCode(next);
    container.style.setProperty("--diff-code-size", `${size}px`);
  };
  apply(size);
  const distance = ([a, b]) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  const options = { passive: false };
  container.addEventListener("touchstart", event => {
    if (event.touches.length !== 2 || !distance(event.touches)) return;
    pinch = { start: distance(event.touches), scale: 1 };
    event.preventDefault();
  }, options);
  container.addEventListener("touchmove", event => {
    if (!pinch) return;
    event.preventDefault();
    if (event.touches.length !== 2) return;
    // One point per 0.1 of scale, like the terminal pinch.
    const steps = Math.trunc((distance(event.touches) / pinch.start - pinch.scale) * 10);
    if (!steps) return;
    pinch.scale += steps / 10;
    apply(size + steps);
  }, options);
  const finish = event => {
    if (!pinch || event.touches.length >= 2) return;
    pinch = null;
    try { localStorage.setItem(codeSizeKey, String(size)); } catch { /* Keep the live size. */ }
  };
  container.addEventListener("touchend", finish);
  container.addEventListener("touchcancel", finish);
}

let entryId = 0;

// The sheet's view model for one Diff reply: the summary and raw text above, the
// file groups the list and the page share, and the truncation note. The Vue
// components render it; hunkwork renders each file's rows.
export function diffModel(result, { inspect, phoneList }) {
  const patch = result.patch || "";
  const model = { summary: !result.ok ? "No Git worktree" : `Against ${result.base || "HEAD"}${result.truncated ? " · truncated" : ""}`,
    raw: patch || "No changes", rawHidden: false, structured: false, large: false, groups: [], listing: undefined,
    truncation: "", originalPatch: "" };
  if (!inspect) return model;
  if (!result.ok) return Object.assign(model, { rawHidden: true });
  const headOnly = result.base === "HEAD";
  const base = !headOnly && result.base;
  const truncated = phoneList && result.truncated;
  const local = Array.isArray(result.uncommitted) && result.uncommitted.every(p => typeof p === "string")
    ? new Set(result.uncommitted) : null;
  model.summary = [headOnly ? "Uncommitted changes only" : base ? `Against ${base}` : "Comparison base unavailable",
    !headOnly && !local ? "Local classification unavailable" : "", !phoneList && result.truncated ? "truncated" : ""].filter(Boolean).join(" · ");
  const supplied = Array.isArray(result.hunkwork_files) && result.hunkwork_files.length > 0;
  const omitted = "Too large to send whole — the files after these were left out.";
  const incomplete = "The patch was truncated. The received text is shown below.";
  if (truncated && !patch) {
    return Object.assign(model, { rawHidden: true, listing: [],
      truncation: "Too large to send — the first file alone is over the limit." });
  }
  if (!patch && !supplied) {
    model.raw = result.truncated ? "Too large to send — no files included." :
      headOnly ? "No uncommitted changes" : base ? `No differences returned against ${base}.` : "No patch returned.";
    return model;
  }
  // Numbered rows aren't windowed. For large complete replies keep the existing
  // raw view; for a verified truncated reply keep its list and use raw per-file text.
  const large = patch.split("\n", 3001).length > 3000;
  let structured;
  if (truncated) {
    structured = unifiedFiles(patch, { truncated: true })?.map(legacyFile);
  } else if (!result.truncated && !large) {
    if (supplied) {
      const originals = new Map(patchPaths(patch).map(file => [file.path, file.patch]));
      structured = result.hunkwork_files.map(file => {
        const original = originals.get(file.path);
        return { ...file, addedFile: file.status === "added", currentPath: file.status === "removed" ? null : file.path,
          similarity: file.status === "renamed" && original?.match(/^similarity index (\d+%)$/m)?.[1],
          rawPatch: original ?? JSON.stringify(file) };
      });
    } else structured = unifiedFiles(patch)?.map(legacyFile);
  }
  const files = structured || patchPaths(patch);
  if (!files.length) return Object.assign(model, { truncation: truncated ? incomplete : "" });
  Object.assign(model, { rawHidden: Boolean(structured), structured: Boolean(structured), large });
  const entry = (file, index) => ({ id: ++entryId, file, index,
    preview: Boolean(structured) && /\.(?:md|markdown|mdown|mkd)$/i.test(file.path) });
  function group(title, members, empty) {
    const ordered = phoneList ? fileOrder(members) : members;
    model.groups.push({ title, empty, entries: ordered.map(file => entry(file)) });
  }
  if (headOnly) {
    group("Uncommitted changes only", files);
  } else if (!local) {
    group("Changed files", files);
  } else {
    const worktree = [], other = [];
    for (const file of files) {
      (local.has(file.path) || local.has(file.previousPath) ? worktree : other).push(file);
    }
    if (worktree.length || base) group("Uncommitted", worktree,
      local.size ? "No uncommitted files in this patch." : "No uncommitted changes");
    if (other.length) group(base ? `Committed on this branch · against ${base}` : "Other changed files", other);
  }
  model.groups.flatMap(g => g.entries).forEach((e, index) => { e.index = index; });
  if ((supplied || truncated) && structured && patch) model.originalPatch = patch;
  model.listing = structured ? model.groups : null;
  model.truncation = truncated ? (structured ? omitted : incomplete) : "";
  return model;
}
