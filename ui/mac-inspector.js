const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });
const relativeTime = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
const relativeUnits = [["year", 31536000], ["month", 2592000], ["week", 604800],
  ["day", 86400], ["hour", 3600], ["minute", 60], ["second", 1]];

export function creationDate(value) {
  if (!value || value.startsWith("0001-01-01")) return "";
  const time = Date.parse(value);
  return Number.isFinite(time) ? dateTime.format(time) : "";
}

export function lastOpened(value) {
  const time = Date.parse(value);
  if (!(time > 0)) return "";
  const seconds = (time - Date.now()) / 1000;
  const [unit, scale] = relativeUnits.find(([, size]) => Math.abs(seconds) >= size) || relativeUnits.at(-1);
  return relativeTime.format(Math.trunc(seconds / scale), unit);
}

function quantity(value, noun, suffix) {
  if (!Number.isSafeInteger(value) || value < 0) return `${noun} count unknown`;
  return `${value} ${noun}${value === 1 ? "" : "s"} ${suffix}`.trim();
}

export function changeSummary(status, counts) {
  // Go omits zero counts. Swift falls back to the worktree flags when no
  // positive count was supplied, and only calls a known worktree clean.
  const files = counts?.ok === true && counts.files;
  const commits = counts?.ok === true && counts.commits;
  const parts = [];
  if (Number.isSafeInteger(files) && files > 0) parts.push(quantity(files, "file", "changed"));
  else if (status?.dirty === true) parts.push("uncommitted changes");
  if (Number.isSafeInteger(commits) && commits > 0) parts.push(quantity(commits, "commit", "unpushed"));
  else if (status?.unpushed === true) parts.push("unpushed commits");
  return parts.join(", ") || (status?.ok === true ? "clean" : "");
}

// The core's PR check states, in the words every surface uses.
export const checkWords = { PASSING: "passing", FAILING: "failing", PENDING: "running" };

export function prStatus(pr) {
  if (!pr) return "";
  return [pr.state?.toLowerCase(), checkWords[pr.ci] && `checks ${checkWords[pr.ci]}`, pr.unresolved > 0 && quantity(pr.unresolved, "open comment", ""),
    pr.mergeable === "CONFLICTING" && "conflicts"].filter(Boolean).join(" · ");
}

export function webTag(value) {
  if (!/^https?:\/\/[^/\\?#\s]/i.test(value) || /[\\\s\u0000-\u001f\u007f]/.test(value)) return null;
  try {
    const url = new URL(value);
    return url.hostname && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}

export function copyText(value) {
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(value);
  const copy = event => {
    event.clipboardData.setData("text/plain", value);
    event.preventDefault();
  };
  document.addEventListener("copy", copy, { once: true });
  try {
    if (!document.execCommand("copy")) throw Error("Clipboard unavailable");
  } finally {
    document.removeEventListener("copy", copy);
  }
}
