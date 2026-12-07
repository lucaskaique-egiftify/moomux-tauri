import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { gotoStoredApp, launchBrowser } from "./ui-browser.mjs";

async function capture(page, name) {
  if (process.env.MOOMUX_BATCH_CAPTURE)
    await page.screenshot({path: join(process.env.MOOMUX_BATCH_CAPTURE, `${name}.png`)});
}

async function fixture(t, platform = "Macintosh", colorScheme = "light", {extra = 0, native = false} = {}) {
  const browser = await launchBrowser();
  t.after(() => browser.close());
  const phone = platform !== "Macintosh";
  const page = await browser.newPage({userAgent: platform, colorScheme, isMobile: phone, hasTouch: phone,
    viewport:phone ? {width:390,height:844} : {width:1050, height:680}});
  page.setDefaultTimeout(15000);
  await page.addInitScript(({phone, platform, extra, native}) => {
    window.moomuxDesktop = !phone;
    localStorage.setItem("host", "fixture.invalid");
    const ids = ["pane", "one", "two", ...Array.from({length: extra}, (_, i) => `session-${i + 3}`)];
    const sessions = ids.map(id => ({id, name:id, project:"Example", worktree_path:`/demo/${id}`}));
    const views = Object.fromEntries(sessions.map(s => [s.id, {state:"working"}]));
    let order = ["Example", "Second"];
    views.one.pr = {state:"MERGED"};
    window.trace = [];
    window.backState = [];
    window.nativeMessages = [];
    if (platform === "Android") window.moomuxAndroidRowMenuBack = {postMessage: state => backState.push(state)};
    if (native) {
      localStorage.setItem("macTerminalRenderer", "native");
      window.webkit = {messageHandlers: {moomuxGhostty: {postMessage(message) {
        nativeMessages.push(message);
        if (message.op === "open") queueMicrotask(() => dispatchEvent(new CustomEvent("ghostty-input", {
          detail: {instance: message.instance, data: {cols: 80, rows: 24}},
        })));
      }}}};
    }
    let publish;
    window.editFixture = (id, patch) => {
      Object.assign(sessions.find(s => s.id === id), patch);
      publish();
    };
    window.__TAURI__ = {core:{Channel:class {}, async invoke(method, args) {
      if (method === "watch") {
        publish = () => args.snapshots.onmessage(structuredClone({sessions, views}));
        publish();
        return new Promise(() => {});
      }
      if (method === "attach") {
        trace.push(["attach", args.request.id]);
        if (!args.request.native) args.bytes.onmessage(new TextEncoder().encode("Fixture pane"));
        return new Promise(() => {});
      }
      if (method !== "session_action") return;
      const { method: action, args: data } = args.action;
      const id = data?.id;
      trace.push(action === "MoveProject" ? [action, data.name, data.delta] :
        [action, id, data?.on ?? data?.name ?? data?.ids]);
      if (action === "Config") return {cfg:{projects:{Example:{}, Second:{}}, order, folders:{Inbox:{}}}};
      if (action === "MoveProject") order = [...order].reverse();
      if (action === "WorktreeStatus") {
        if (window.deferCheck === id) await new Promise(resolve => { window.finishCheck = resolve; });
        return {ok:window.unknown !== id, dirty:id === "one"};
      }
      if (action === "ChangeSummary") return {ok:true, files:id === "one" ? (window.fixtureFileCount || 2) : 0,
        commits:id === "one" ? 3 : 0};
      if (action === "DeleteSession" && id === window.deferDelete)
        await new Promise(resolve => { window.finishDelete = resolve; });
      if (action === window.refuse && id === "two") throw Error("Fixture refusal");
      const flag = {SetSessionProtected:"protected", SetSessionArchived:"archived", SetSessionPinned:"pinned"}[action];
      if (flag) editFixture(id, {[flag]:data.on});
      if (action === "SetSessionFolder") editFixture(id, {folder:data.name});
      if (action === "ReorderSessions") {
        sessions.sort((a, b) => data.ids.indexOf(a.id) - data.ids.indexOf(b.id));
        publish();
      }
      if (action === "KillTmux") { views[id].state = "parked"; publish(); }
      if (action === "DeleteSession") { sessions.splice(sessions.findIndex(s => s.id === id), 1); delete views[id]; publish(); }
      return {};
    }}};
  }, {phone, platform, extra, native});
  await gotoStoredApp(page, {csp: true});
  const row = id => page.locator(`#sessions .row[data-session-id="${id}"]`);
  if (phone) await page.getByRole("button", {name:"List options"}).click();
  else {
    await row("pane").click();
    await page.waitForFunction(() => trace.some(([m]) => m === "attach"));
    await page.locator("#mac-workspace-options").click();
  }
  await page.getByRole("button", {name:/^select sessions$/i}).click();
  const bar = page.getByRole("region", {name:"Selected session actions"});
  const action = name => bar.getByRole("button", {name, exact:true});
  const fileDialog = page.locator("dialog.mac-batch-confirm");
  const shell = page.locator("dialog.batch-delete-shell");
  const dialog = shell.locator(".pilot-confirm");
  const closed = () => page.locator("dialog.batch-delete-shell[open]").waitFor({state: "detached"});
  const trace = method => page.evaluate(method => window.trace.filter(([m]) => m === method), method);
  const markBoth = async () => { await row("one").click(); await row("two").click(); };
  return {page, row, bar, action, dialog, fileDialog, shell, closed, trace, markBoth};
}

test("iPhone: reorder handles retain marked rows and submit the full project order", async t => {
  const {page, row, action, trace} = await fixture(t, "iPhone");
  await page.evaluate(() => editFixture("pane", {archived:true}));
  await row("one").click();
  const grip = page.getByRole("button", {name:"Reorder one", exact:true});
  const from = await grip.boundingBox();
  const to = await row("two").boundingBox();
  await grip.click();
  assert.deepEqual(await trace("ReorderSessions"), []);
  assert.equal(await row("one").getAttribute("aria-pressed"), "true");
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2, to.y + to.height * .8, {steps:8});
  await page.locator('[data-phone-drop-edge="after"]').waitFor();
  await page.mouse.up();
  await page.waitForFunction(() => document.querySelector("#sessions .row")?.dataset.sessionId === "two");
  assert.deepEqual(await trace("ReorderSessions"), [["ReorderSessions", undefined, ["pane", "two", "one"]]]);
  assert.equal(await row("one").getAttribute("aria-pressed"), "true");
  assert.equal(await row("two").getAttribute("aria-pressed"), "false");
  assert.ok(await action("Delete (1)").isEnabled());
  assert.deepEqual(await trace("attach"), []);
  await page.getByRole("button", {name:"Done", exact:true}).click();
  assert.ok(await grip.isHidden());
});

test("iPhone: a project handle moves its group without clearing the selection", async t => {
  const {page, row, trace} = await fixture(t, "iPhone");
  await page.evaluate(() => editFixture("pane", {project:"Second"}));
  await row("one").click();
  const grip = await page.getByRole("button", {name:"Reorder Example", exact:true}).boundingBox();
  const lastRow = await row("pane").boundingBox();
  const x = grip.x + grip.width / 2;
  await page.mouse.move(x, grip.y + grip.height / 2);
  await page.mouse.down();
  await page.mouse.move(x, lastRow.y + lastRow.height * .8, {steps:8});
  await page.mouse.up();
  await page.waitForFunction(() => document.querySelector("[data-drag-project]")?.dataset.dragProject === "Second");
  assert.deepEqual(await trace("MoveProject"), [["MoveProject", "Example", 1]]);
  assert.equal(await row("one").getAttribute("aria-pressed"), "true");
  assert.deepEqual(await trace("attach"), []);
});

for (const theme of ["light","dark"]) test(`iPhone ${theme}: selection replaces search, checks risks and skips protected sessions`, async t => {
  const {page, row, action, dialog, trace} = await fixture(t, "iPhone", theme);
  assert.ok(await page.getByRole("searchbox").isHidden());
  assert.ok(await page.getByRole("button", {name:"New session",exact:true}).isHidden());
  assert.ok(await action("Delete (0)").isDisabled());
  await action("Merged or Closed").click();
  assert.equal(await row("one").getAttribute("aria-pressed"), "true");
  await page.evaluate(() => editFixture("two", {protected:true}));
  await row("two").click();
  await action("Delete (1)").click();
  const warning = dialog.getByText(/Stops live tmux sessions/);
  await warning.waitFor();
  await dialog.getByText(/Protected sessions will stay: two/).waitFor();
  await dialog.getByText(/2 changed files/).waitFor();
  const summary = dialog.getByText(/1 session has changes/);
  await summary.waitFor();
  const cancel = dialog.getByRole("button", {name:"Cancel"});
  const [sheet, list, risk, footer, button] = await Promise.all(
    [dialog, dialog.getByRole("list"), summary, warning, cancel].map(el => el.boundingBox()));
  assert.ok(await dialog.evaluate(el => el.classList.contains("pilot-confirm-mobile")));
  assert.ok(sheet.y > 0 && sheet.y + sheet.height <= page.viewportSize().height);
  assert.ok(footer.y + footer.height <= list.y && list.y + list.height <= risk.y && risk.y + risk.height <= button.y);
  assert.ok(await cancel.evaluate(el => el === document.activeElement));
  if (theme === "light") await capture(page, "iphone");
  await cancel.click();
  assert.equal(await row("one").getAttribute("aria-pressed"), "true");
  assert.equal(await row("two").getAttribute("aria-pressed"), "true");
  assert.ok(await action("Delete (1)").isEnabled());
  assert.deepEqual(await trace("DeleteSession"), []);
  await page.getByRole("button", {name:"Done", exact:true}).click();
  await page.getByRole("searchbox").waitFor();
  await page.getByRole("button", {name:"List options"}).click();
  await page.getByRole("button", {name:"Select Sessions",exact:true}).click();
  assert.ok(await action("Delete (0)").isDisabled());
  await row("one").click();
  await action("Delete (1)").click();
  await dialog.getByRole("button", {name:"Delete 1 session",exact:true}).click();
  await page.getByRole("searchbox").waitFor();
  assert.deepEqual((await trace("DeleteSession")).map(r => r[1]), ["one"]);
  assert.deepEqual(await trace("attach"), []);
});

test("Mac: marking and filing keeps the pane; flags reach each marked ID and partial failure leaves only unfinished work", async t => {
  const {page, row, bar, action, fileDialog, trace, markBoth} = await fixture(t);
  await action("Select merged or closed").click();
  assert.equal(await row("one").getAttribute("aria-pressed"), "true");
  await row("two").click();
  await page.evaluate(() => { window.refuse = "SetSessionPinned"; });
  await action("Pin").click();
  await page.getByText(/1 of 2 processed.*Fixture refusal/).waitFor();
  assert.equal(await row("one").getAttribute("aria-pressed"), "false");
  assert.equal(await row("two").getAttribute("aria-pressed"), "true");
  await page.evaluate(() => { window.refuse = ""; });
  await action("Pin").click();
  await markBoth();
  await action("Protect").click();
  await markBoth();
  await bar.getByText("2 selected · 2 protected").waitFor();
  assert.ok(await action("Delete").isDisabled());
  await action("Unprotect").click();
  await markBoth();
  await action("File").click();
  await fileDialog.getByRole("combobox").selectOption("Inbox");
  await fileDialog.getByRole("button", {name:"File"}).click();
  await markBoth();
  await action("Archive").click();
  await row("two").waitFor({state:"hidden"});
  for (const method of ["SetSessionFolder", "SetSessionArchived"]) {
    assert.deepEqual((await trace(method)).map(r => r[1]), ["one","two"]);
  }
  assert.deepEqual(await trace("attach"), [["attach","pane"]]);
  assert.equal(await row("pane").getAttribute("aria-current"), "true");
});

test("Mac: Park acts immediately; batch Delete checks hazards, replacement IDs, and protected targets", async t => {
  const {page, row, action, dialog, shell, closed, trace, markBoth} = await fixture(t);
  await markBoth();
  // Like Swift, Kill tmux asks nothing: the worktree stays and Attach brings it back.
  await action("Park").click();
  await page.waitForFunction(() => trace.filter(r => r[0] === "KillTmux").length === 2);
  assert.deepEqual((await trace("KillTmux")).map(r => r[1]), ["one","two"]);
  assert.equal(await shell.evaluate(d => d.open), false);
  const cancel = () => dialog.getByRole("button", {name:"Cancel"}).click();
  await markBoth();
  await page.evaluate(() => { window.unknown = "two"; });
  await action("Delete").click();
  await dialog.getByRole("listitem").filter({hasText: "Example · two"}).getByText("⚠︎ couldn't check").waitFor();
  const accept = dialog.getByRole("button", {name:/^Delete \d sessions?$/});
  assert.ok(await accept.isEnabled());
  await page.evaluate(() => { window.unknown = ""; });
  await accept.click();
  await dialog.getByRole("alert").getByText(/two: worktree status changed/).waitFor();
  assert.deepEqual(await trace("DeleteSession"), []);
  await cancel();
  await action("Delete").click();
  await dialog.getByText("2 changed files, 3 unpushed commits").waitFor();
  await page.evaluate(() => { window.fixtureFileCount = 4; });
  await accept.click();
  await dialog.getByRole("alert").getByText(/one: worktree status changed/).waitFor();
  assert.deepEqual(await trace("DeleteSession"), []);
  await cancel();
  await action("Delete").click();
  await page.evaluate(() => editFixture("two", {protected:true}));
  await dialog.getByText(/two is protected from deletion/).waitFor();
  await cancel();
  assert.ok(await action("Delete").isEnabled()); // protected members are skipped, not blocking
  await page.evaluate(() => editFixture("two", {protected:false}));
  await action("Delete").click();
  await page.evaluate(() => editFixture("two", {id:"replacement"}));
  await dialog.getByText(/two is no longer available/).waitFor();
  await cancel();
  assert.deepEqual(await trace("DeleteSession"), []);
  await action("Delete").click();
  await accept.click();
  await closed();
  assert.deepEqual((await trace("DeleteSession")).map(r => r[1]), ["one"]);
  assert.equal(await row("pane").getAttribute("aria-current"), "true");
  assert.deepEqual(await trace("attach"), [["attach","pane"]]);
});

test("Mac: complete scrollable review, native-pane lockdown, and one dispatch per target across partial failure", async t => {
  const {page, row, action, dialog, closed, trace, markBoth} = await fixture(t, "Macintosh", "light", {extra: 10, native: true});
  await markBoth();
  for (let i = 3; i <= 12; i++) await row(`session-${i}`).click();
  await page.evaluate(() => { window.unknown = "two"; window.deferCheck = "one"; });
  await action("Delete").click();
  const list = dialog.getByRole("list", {name: "Items to review"});
  const accept = dialog.getByRole("button", {name: "Delete 12 sessions"});
  const cancel = dialog.getByRole("button", {name: "Cancel"});
  await list.getByText("Example · session-12", {exact: true}).waitFor();
  assert.equal(await list.getByRole("listitem").count(), 12);
  assert.ok(await list.evaluate(el => el.scrollHeight > el.clientHeight));
  assert.ok(await cancel.evaluate(el => el === document.activeElement));
  assert.ok(await accept.isDisabled());
  assert.ok(await page.evaluate(() => nativeMessages.findLast(m => m.op === "modal").blocked));
  await page.waitForFunction(() => window.finishCheck);
  await page.evaluate(() => { window.deferCheck = ""; finishCheck(); });
  await dialog.getByText("2 changed files, 3 unpushed commits").waitFor();
  await dialog.getByText("⚠︎ couldn't check").waitFor();
  await dialog.getByText("No changed files or unpushed commits").first().waitFor();
  await dialog.getByText("2 sessions have changes or could not be checked.").waitFor();
  await capture(page, "mac");
  await page.keyboard.press("Escape");
  await closed();
  assert.ok(await action("Delete").evaluate(el => el === document.activeElement));
  assert.ok(await page.evaluate(() => !nativeMessages.findLast(m => m.op === "modal").blocked));
  assert.deepEqual(await trace("DeleteSession"), []);

  await page.evaluate(() => { window.refuse = "DeleteSession"; window.deferDelete = "one"; });
  await action("Delete").click();
  await accept.waitFor();
  await page.waitForFunction(() => !document.querySelector("[data-pilot-confirm-accept]")?.disabled);
  await accept.evaluate(el => { el.click(); el.click(); });
  await page.waitForFunction(() => window.finishDelete);
  await page.keyboard.press("Escape");
  assert.ok(await dialog.isVisible());
  assert.ok(await cancel.isDisabled());
  assert.ok(await accept.isDisabled());
  assert.ok(await page.evaluate(() => nativeMessages.findLast(m => m.op === "modal").blocked));
  assert.deepEqual(await trace("DeleteSession"), [["DeleteSession", "one", undefined]]);
  await page.evaluate(() => finishDelete());
  await closed();
  await page.getByText(/Couldn't delete 1 of 12:.*two: Fixture refusal/s).waitFor();
  assert.deepEqual((await trace("DeleteSession")).map(entry => entry[1]),
    ["one", "two", ...Array.from({length: 10}, (_, i) => `session-${i + 3}`)]);
});

test("Android: Back cancels the review and stays locked during pending Delete", async t => {
  const {page, row, action, dialog, closed, trace, markBoth} = await fixture(t, "Android", "dark");
  await markBoth();
  await page.evaluate(() => { window.unknown = "two"; });
  await action("Delete (2)").tap();
  const accept = dialog.getByRole("button", {name: "Delete 2 sessions"});
  const back = () => page.evaluate(() => dispatchEvent(new Event("moomux-android-row-menu-back")));
  await dialog.getByText("⚠︎ couldn't check").waitFor();
  await capture(page, "android");
  assert.equal(await page.evaluate(() => backState.at(-1)), "open");
  await back();
  await closed();
  assert.equal(await page.evaluate(() => backState.at(-1)), "close");
  assert.equal(await row("one").getAttribute("aria-pressed"), "true");
  assert.deepEqual(await trace("DeleteSession"), []);
  await page.evaluate(() => { window.deferDelete = "one"; });
  await action("Delete (2)").tap();
  await accept.tap();
  await page.waitForFunction(() => window.finishDelete);
  await back();
  assert.equal(await page.evaluate(() => backState.at(-1)), "open");
  assert.ok(await dialog.isVisible());
  await page.evaluate(() => finishDelete());
  await closed();
  assert.equal(await page.evaluate(() => backState.at(-1)), "close");
  assert.deepEqual((await trace("DeleteSession")).map(entry => entry[1]), ["one", "two"]);
  assert.deepEqual(await trace("attach"), []);
});
