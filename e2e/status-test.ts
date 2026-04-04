/**
 * Integration test: Set GitHub profile status via web UI, verify it in the GitHub Android app.
 *
 * Run: npx tsx e2e/status-test.ts
 */

import { launchChrome, getSessionContext, closeChrome } from "./chrome-session";
import * as phone from "./adb";
import { type TestResult, type TestStep, writeAndOpenReport } from "./report";

const STATUS_TEXT = "Working on cross-platform testing";
const RECORDING_PATH = "e2e/recording-status.mp4";

const result: TestResult = {
  name: "GitHub Status — Web to Android",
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
  // --- Device check ---
  const s0 = step("Android device connected");
  const devices = phone.listDevices();
  if (devices.length === 0) {
    s0.status = "fail";
    s0.detail = "No Android device found via ADB";
    throw new Error("No Android device connected!");
  }
  s0.status = "pass";
  s0.detail = `Device: ${devices[0]}`;

  // --- Screen recording ---
  const s1 = step("Start screen mirror & recording");
  phone.startScreenRecord(RECORDING_PATH);
  await phone.wait(2000);
  s1.status = "pass";

  // --- Launch Chrome ---
  const s2 = step("Launch Chrome with user session");
  let t = Date.now();
  await launchChrome();
  const { browser, context } = await getSessionContext();
  const page = await context.newPage();
  s2.status = "pass";
  s2.duration = Date.now() - t;

  // --- Open profile & set status ---
  const s3 = step("Open GitHub profile page");
  t = Date.now();
  await page.goto("https://github.com/tolmachevroman", {
    waitUntil: "domcontentloaded",
    timeout: 15000,
  });
  await page.waitForTimeout(3000);
  s3.status = "pass";
  s3.duration = Date.now() - t;

  const s4 = step("Open status dialog");
  t = Date.now();
  const setBtn = page.locator("button:has-text('Set status')").first();
  const statusArea = page
    .locator(
      "[data-team-hovercards-enabled] .user-status-container button, .js-user-status-container button"
    )
    .first();
  if ((await setBtn.count()) > 0 && (await setBtn.boundingBox())) {
    await setBtn.click();
  } else if ((await statusArea.count()) > 0) {
    await statusArea.click();
  } else {
    await page
      .locator("button")
      .filter({ hasText: /status/i })
      .first()
      .click();
  }
  await page.waitForTimeout(2000);
  s4.status = "pass";
  s4.duration = Date.now() - t;

  const s5 = step(`Set status to "${STATUS_TEXT}"`);
  t = Date.now();
  const statusInput = page.locator("#user-status-status-input");
  await statusInput.clear();
  await statusInput.fill(STATUS_TEXT);
  await page.waitForTimeout(500);
  const submitBtn = page.locator(
    'button[type="submit"]:has-text("Set status")'
  );
  await submitBtn.click();
  await page.waitForTimeout(3000);
  s5.status = "pass";
  s5.duration = Date.now() - t;

  // --- Verify on web ---
  const s6 = step("Verify status on web profile");
  t = Date.now();
  await page.reload({ waitUntil: "domcontentloaded", timeout: 15000 });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: "e2e/web-profile-status.png" });
  const webStatusOk = (await page.locator(`text=${STATUS_TEXT}`).count()) > 0;
  s6.status = webStatusOk ? "pass" : "fail";
  s6.detail = webStatusOk
    ? `"${STATUS_TEXT}" found on profile page`
    : "Status text not found on web profile";
  s6.screenshot = "e2e/web-profile-status.png";
  s6.duration = Date.now() - t;

  // --- Verify on Android ---
  const s7 = step("Open profile on Android");
  t = Date.now();
  phone.openUrl("https://github.com/tolmachevroman");
  await phone.wait(8000);
  s7.status = "pass";
  s7.duration = Date.now() - t;

  const s8 = step("Verify status text on phone screen");
  t = Date.now();
  const foundStatus = await phone.waitForText(STATUS_TEXT, 15000);
  const screenshotApp = "e2e/android-profile-status.png";
  phone.screenshot(screenshotApp);
  s8.status = foundStatus ? "pass" : "fail";
  s8.detail = foundStatus
    ? `"${STATUS_TEXT}" found in UI hierarchy`
    : "Status text not found on phone screen";
  s8.screenshot = screenshotApp;
  s8.duration = Date.now() - t;

  await phone.wait(3000);

  // --- Cleanup ---
  const s9 = step("Clear status");
  try {
    await page.goto("https://github.com/tolmachevroman", {
      waitUntil: "domcontentloaded",
      timeout: 15000,
    });
    await page.waitForTimeout(2000);
    const statusBtn = page.locator(`text=${STATUS_TEXT}`).first();
    await statusBtn.click({ timeout: 5000 });
    await page.waitForTimeout(1000);
    const clearBtn = page.locator('button:has-text("Clear status")');
    if ((await clearBtn.count()) > 0) {
      await clearBtn.click();
      await page.waitForTimeout(1000);
    }
    s9.status = "pass";
  } catch {
    s9.status = "skip";
    s9.detail = "Could not clear automatically — clear manually on GitHub";
  }

  // --- Finalize ---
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
  // Add the crash as a failed step
  result.steps.push({
    name: "Unexpected error",
    status: "fail",
    detail: String(err),
  });
  writeAndOpenReport(result);
  process.exit(1);
});
