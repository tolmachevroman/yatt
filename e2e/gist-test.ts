/**
 * Integration test: Create a GitHub Gist in Chrome, verify it on the Android phone.
 *
 * Run: npx tsx e2e/gist-test.ts
 */

import { launchChrome, getSessionContext, closeChrome } from "./chrome-session";
import * as phone from "./adb";
import { type TestResult, type TestStep, writeAndOpenReport } from "./report";

const GIST_DESCRIPTION = `e2e-test-${Date.now()}`;
const GIST_CONTENT = `Hello from integration test!\nTimestamp: ${new Date().toISOString()}`;
const RECORDING_PATH = "e2e/recording-gist.mp4";

const result: TestResult = {
  name: "GitHub Gist — Web to Android",
  steps: [],
  recording: RECORDING_PATH,
  startedAt: new Date(),
};

function step(name: string): TestStep {
  const s: TestStep = { name, status: "skip" };
  result.steps.push(s);
  return s;
}

async function main() {
  const s0 = step("Android device connected");
  const devices = phone.listDevices();
  if (devices.length === 0) {
    s0.status = "fail";
    s0.detail = "No Android device found via ADB";
    throw new Error("No Android device connected!");
  }
  s0.status = "pass";
  s0.detail = `Device: ${devices[0]}`;

  const s1 = step("Start screen mirror & recording");
  phone.startScreenRecord(RECORDING_PATH);
  await phone.wait(2000);
  s1.status = "pass";

  const s2 = step("Launch Chrome with user session");
  let t = Date.now();
  await launchChrome();
  const { browser, context } = await getSessionContext();
  const page = await context.newPage();
  s2.status = "pass";
  s2.duration = Date.now() - t;

  const s3 = step("Navigate to gist.github.com");
  t = Date.now();
  await page.goto("https://gist.github.com/", {
    waitUntil: "domcontentloaded",
    timeout: 15000,
  });
  await page.waitForTimeout(2000);
  const createBtn = page.locator(
    'button[type="submit"]:has-text("Create secret gist")'
  );
  const loggedIn = (await createBtn.count()) > 0;
  s3.status = loggedIn ? "pass" : "fail";
  s3.detail = loggedIn ? "Logged into GitHub" : "Not logged in — cannot create gist";
  s3.duration = Date.now() - t;
  if (!loggedIn) throw new Error("Not logged into GitHub");

  const s4 = step("Fill gist form and create");
  t = Date.now();
  await page.locator('input[name="gist[description]"]').fill(GIST_DESCRIPTION);
  await page.locator('input[name="gist[contents][][name]"]').fill("test.md");
  const cmEditor = page.locator(".CodeMirror").first();
  await cmEditor.click();
  await page.keyboard.type(GIST_CONTENT);
  await createBtn.click();
  await page.waitForURL(/gist\.github\.com\//, { timeout: 15000 });
  const gistUrl = page.url();
  s4.status = "pass";
  s4.detail = gistUrl;
  s4.duration = Date.now() - t;

  const s5 = step("Verify gist content on phone");
  t = Date.now();
  phone.openUrl(gistUrl);
  const foundContent = await phone.waitForText(
    "Hello from integration test",
    15000
  );
  const screenshotBrowser = "e2e/android-gist-browser.png";
  phone.screenshot(screenshotBrowser);
  s5.status = foundContent ? "pass" : "fail";
  s5.detail = foundContent
    ? "Gist content found on phone screen"
    : "Gist content NOT found on phone screen";
  s5.screenshot = screenshotBrowser;
  s5.duration = Date.now() - t;

  const s6 = step("Verify gist description on phone");
  const foundDesc = phone.isTextOnScreen(GIST_DESCRIPTION);
  s6.status = foundDesc ? "pass" : "fail";
  s6.detail = foundDesc
    ? `"${GIST_DESCRIPTION}" found on screen`
    : "Description not found on screen";

  await phone.wait(3000);

  // Finalize
  phone.stopScreenRecord();
  await phone.wait(1000);
  await page.close();
  await browser.close();
  closeChrome();

  result.finishedAt = new Date();
  writeAndOpenReport(result);

  const allPassed = result.steps.every((s) => s.status !== "fail");
  if (!allPassed) process.exit(1);
}

main().catch((err) => {
  console.error("Test failed:", err);
  phone.stopScreenRecord();
  closeChrome();
  result.finishedAt = new Date();
  result.steps.push({
    name: "Unexpected error",
    status: "fail",
    detail: String(err),
  });
  writeAndOpenReport(result);
  process.exit(1);
});
