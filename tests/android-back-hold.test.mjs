import assert from "node:assert/strict";
import test from "node:test";

test("overlapping Android Back holders keep the interceptor on until the last one lets go", async () => {
  const sent = [];
  globalThis.window = { moomuxAndroidRowMenuBack: { postMessage: state => sent.push(state) } };
  const { holdAndroidBack, rearmAndroidBack } = await import("../ui/android-back-hold.js");
  const menu = holdAndroidBack();
  const confirmation = holdAndroidBack();
  menu();
  menu(); // releasing twice does not drop the other holder
  assert.ok(!sent.includes("close"));
  rearmAndroidBack();
  assert.equal(sent.at(-1), "open");
  confirmation();
  assert.deepEqual(sent.filter(state => state === "close"), ["close"]);
  sent.length = 0;
  rearmAndroidBack();
  assert.deepEqual(sent, [], "nothing holds Back, so it is not re-armed");
  delete globalThis.window;
});
