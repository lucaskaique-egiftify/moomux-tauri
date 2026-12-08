import assert from "node:assert/strict";
import test from "node:test";
import { appUrl, launchBrowser } from "./ui-browser.mjs";
import { installDemoBrowser } from "./ui-demo-browser.mjs";

test("Mac cancelling a Manage confirmation shows the terminal surface again", async t => {
  const browser = await launchBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage({userAgent:"Macintosh"});
  await installDemoBrowser(page, {desktop:true});
  await page.goto(appUrl);
  await page.locator('.row[data-session-id="0"]').click();
  await page.locator(".xterm-helper-textarea").waitFor({state:"attached"});
  const surface = () => page.locator(".xterm-helper-textarea").evaluate(el => {
    const root = el.closest("[inert], .xterm").parentElement;
    return {inert: !!el.closest("[inert]"), hidden: getComputedStyle(root).visibility === "hidden" || getComputedStyle(el.closest(".xterm")).visibility === "hidden"};
  });
  await page.locator("#mac-workspace-options").click();
  await page.locator("#manage").click();
  await page.locator("#manage-sheet #delete").click();
  const ask = page.locator("#action-confirmation");
  await ask.waitFor();
  assert.equal((await surface()).inert, true);
  await ask.getByRole("button", {name:"Cancel"}).click();
  await ask.waitFor({state:"hidden"});
  await page.locator("#manage-sheet").getByRole("button", {name:"Close"}).or(page.locator("#manage-sheet").getByRole("button", {name:"Done"})).click();
  await page.locator("#manage-sheet").waitFor({state:"hidden"});
  assert.deepEqual(await surface(), {inert:false, hidden:false});
});
