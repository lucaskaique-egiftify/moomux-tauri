import { diffContextPlan, expandDiffContext } from "@afitzgerald/hunkwork-web";

// Worktree reads are lazy and verified against the full, unfiltered patch.
// Puts an empty host section before each expandable gap's row (the Vue
// DiffContext teleports its button into it) and returns them with one shared,
// memoized worktree load.
export function placeContextHosts(scroll, file, readText) {
  const plan = readText && diffContextPlan(file);
  if (!plan || !plan.hunks.some(hunk => hunk.lines.length)) return [];
  let worktree;
  const load = () => (worktree ??= readText(file.currentPath).then(text => expandDiffContext(plan, text)));
  const hosts = [];
  for (const [index, gap] of plan.gaps.entries()) {
    if (!index || !gap.before || !gap.count) continue;
    const prior = plan.hunks[index - 1];
    const next = plan.hunks[index];
    if (next.left - prior.left - prior.oldCount !== gap.count) continue;
    const host = document.createElement("section");
    host.setAttribute("aria-label", "Unchanged lines");
    scroll.querySelector(`[data-stream-row="${gap.before}"]`).before(host);
    hosts.push({ gap, host, load });
  }
  return hosts;
}
