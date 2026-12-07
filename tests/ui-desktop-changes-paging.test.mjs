import assert from "node:assert/strict";
import test from "node:test";
import { gotoStoredApp, launchBrowser } from "./ui-browser.mjs";
import { demoBrowserFixture } from "./ui-demo-browser.mjs";

// A real repository has more than one page of history (the Mac returns 40 per page).
// The list scrolls, so the older rows must be brought into view; otherwise the click
// appears to do nothing.
const history = Array.from({ length: 100 }, (_, i) => ({
  hash: i.toString(16).padStart(40, "0"),
  parents: [(i + 1).toString(16).padStart(40, "0")],
  refs: i ? [] : ["HEAD -> refs/heads/main"],
  author: "Morgan Lee", email: "morgan@example.test",
  timestamp: String(1796313600 - i * 3600), subject: `Commit number ${i}`,
}));

test("Load older commits scrolls the new rows into view, page after page", async t => {
  const browser = await launchBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage({ userAgent: "Macintosh", viewport: { width: 1260, height: 800 } });
  await page.addInitScript(({ fixture, history }) => {
    window.moomuxDesktop = window.moomuxLocalSocket = window.moomuxSandboxed = true;
    window.__TAURI__ = { core: { Channel: class {}, async invoke(method, args) {
      if (method === "watch") args.snapshots.onmessage(fixture);
      if (["watch", "attach"].includes(method)) return new Promise(() => {});
      if (method === "take_pairing_links") return [];
      if (method !== "local_changes") return {};
      const { kind, offset = 0 } = args.request;
      if (kind === "working") return { ok: true, patch: "" };
      if (kind === "commit") return { ok: true, patch: "", base_commit: history[0].hash, revision: args.request.hash };
      const rows = history.slice(offset, offset + 41);
      return { commits: rows.slice(0, 40), more: rows.length > 40, basis: "History", head: history[0].hash, unpushed_base: null };
    } } };
  }, { fixture: demoBrowserFixture({ desktop: true }), history });
  await gotoStoredApp(page, { csp: true });
  page.setDefaultTimeout(5000);
  await page.locator('#sessions .row[data-session-id="0"]').click();
  await page.getByRole("button", { name: "Changes", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Changes", exact: true });
  await dialog.getByRole("button", { name: "History", exact: true }).click();
  const more = dialog.getByRole("button", { name: "Load older commits" });
  const inView = index => dialog.locator("[data-commits]").evaluate((list, index) => {
    const row = list.children[index]?.getBoundingClientRect();
    const box = list.getBoundingClientRect();
    return Boolean(row) && row.top >= box.top - 1 && row.bottom <= box.bottom + 1;
  }, index);
  assert.equal(await inView(40), false, "older rows are not loaded yet");
  await more.click();
  await dialog.locator(".changes-commit").nth(40).waitFor();
  assert.equal(await inView(40), true, "the first row after 40 commits is visible");
  // Selecting a row on the second page and refreshing keeps both pages and the selection.
  await dialog.getByRole("button", { name: "Commit number 45" }).click();
  await dialog.getByRole("button", { name: "Refresh", exact: true }).click();
  await dialog.locator('.changes-commit[aria-current="true"]').getByText("Commit number 45").waitFor();
  assert.equal(await dialog.locator(".changes-commit").count(), 80);
  await more.click();
  await dialog.locator(".changes-commit").nth(80).waitFor();
  assert.equal(await inView(80), true, "the first row after 80 commits is visible");
  await more.waitFor({ state: "hidden" });
  assert.equal(await dialog.locator(".changes-commit").count(), 100);
});
