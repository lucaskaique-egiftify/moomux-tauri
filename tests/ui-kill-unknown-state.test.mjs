import assert from "node:assert/strict";
import test from "node:test";
import { appUrl, launchBrowser, phoneUserAgents } from "./ui-browser.mjs";
import { openPhoneRowDetails } from "./ui-phone-row-details.mjs";

// A session whose agent the core does not recognise has state "unknown" but a live tmux session.
// Every platform can kill it. Only a parked session (no tmux) cannot be killed.
const desktops = [
  ["Mac", "Macintosh"],
  ["Windows", "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"],
  ["Ubuntu", "Mozilla/5.0 (X11; Ubuntu; Linux x86_64)"],
];

async function open(browser, userAgent, desktop, state) {
  const page = await browser.newPage({ userAgent, viewport: { width: desktop ? 1200 : 393, height: 852 } });
  await page.addInitScript(state => {
    localStorage.setItem("host", "fixture.example");
    window.moomuxDesktop = state.desktop;
    window.calls = [];
    window.__TAURI__ = { core: { Channel: class {}, async invoke(command, args) {
      if (command === "watch") {
        args.snapshots.onmessage({ sessions: [{ id: "a", name: "Trial", project: "Demo", worktree_path: "/demo/a" }],
          views: { a: { state: state.state } } });
        return new Promise(() => {});
      }
      if (command === "session_action" && args.action.method === "Config") return { cfg: { projects: { Demo: {} } } };
      if (command === "session_action") window.calls.push(args.action.method);
      return {};
    } } };
  }, { state, desktop });
  await page.goto(appUrl);
  return page;
}

// The confirmation must go through too: the action refuses a session it thinks is not live.
async function killAndConfirm(page, kill) {
  await kill.click();
  await page.locator(".pilot-confirm").getByRole("button", { name: "Kill tmux", exact: true }).click();
  await page.waitForFunction(() => window.calls.includes("KillTmux"));
}

for (const [platform, userAgent] of desktops) test(`${platform} row menu enables Kill tmux for an unknown-state session`, async t => {
  const browser = await launchBrowser();
  t.after(() => browser.close());
  for (const [state, enabled] of [["unknown", true], ["parked", false]]) {
    const page = await open(browser, userAgent, true, state);
    await page.locator('#sessions .row[data-session-id="a"]').click({ button: "right" });
    const kill = page.getByRole("menu", { name: /^Actions for/ }).getByRole("menuitem", { name: "Kill tmux", exact: true });
    assert.equal(await kill.isEnabled(), enabled, `${platform} ${state}`);
    if (enabled) await killAndConfirm(page, kill);
    await page.close();
  }
});

for (const [platform, userAgent] of phoneUserAgents) test(`${platform} details enable Kill tmux for an unknown-state session`, async t => {
  const browser = await launchBrowser();
  t.after(() => browser.close());
  for (const [state, enabled] of [["unknown", true], ["parked", false]]) {
    const page = await open(browser, userAgent, false, state);
    await openPhoneRowDetails(page, "Trial");
    await page.getByRole("button", { name: "Actions…", exact: true }).click();
    const kill = page.getByRole("button", { name: "Kill tmux", exact: true }).last();
    assert.equal(await kill.isEnabled(), enabled, `${platform} ${state}`);
    if (enabled) await killAndConfirm(page, kill);
    await page.close();
  }
});
