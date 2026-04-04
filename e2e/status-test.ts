/**
 * Integration test: Set GitHub profile status via web UI, verify it in the GitHub Android app.
 *
 * Run: npx tsx e2e/status-test.ts
 */

import { launchChrome, getSessionContext, closeChrome } from "./chrome-session";
import * as phone from "./adb";
import {
  type TestResult,
  type TestStep,
  writeAndOpenReport,
  cleanArtifacts,
} from "./report";

const STATUS_TEXT = `Testing at ${new Date().toLocaleTimeString()}`;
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

async function openStatusDialog(page: import("playwright").Page) {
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
}

async function main() {
  cleanArtifacts();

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

  // --- Detect GitHub username ---
  const s3 = step("Detect GitHub username");
  t = Date.now();
  await page.goto("https://github.com", {
    waitUntil: "domcontentloaded",
    timeout: 15000,
  });
  await page.waitForTimeout(2000);
  const username = await page.evaluate(() => {
    const meta = document.querySelector('meta[name="user-login"]');
    if (meta) return meta.getAttribute("content");
    const avatar = document.querySelector("img[alt*='@']");
    if (avatar) {
      const alt = avatar.getAttribute("alt") || "";
      return alt.replace("@", "");
    }
    return null;
  });
  if (!username) {
    s3.status = "fail";
    s3.detail = "Could not detect GitHub username — are you logged in?";
    throw new Error("Not logged into GitHub");
  }
  s3.status = "pass";
  s3.detail = `Logged in as ${username}`;
  s3.duration = Date.now() - t;

  const profileUrl = `https://github.com/${username}`;

  // --- Open profile ---
  const s3b = step("Open GitHub profile page");
  t = Date.now();
  await page.goto(profileUrl, {
    waitUntil: "domcontentloaded",
    timeout: 15000,
  });
  await page.waitForTimeout(3000);
  s3b.status = "pass";
  s3b.duration = Date.now() - t;

  // --- Open status dialog and set new status ---
  const s4 = step("Open status dialog");
  t = Date.now();
  await openStatusDialog(page);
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
  const s7 = step("Verify status on web profile");
  t = Date.now();
  await page.reload({ waitUntil: "domcontentloaded", timeout: 15000 });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: "e2e/web-profile-status.png" });
  const webStatusOk = (await page.locator(`text=${STATUS_TEXT}`).count()) > 0;
  s7.status = webStatusOk ? "pass" : "fail";
  s7.detail = webStatusOk
    ? `"${STATUS_TEXT}" found on profile page`
    : "Status text not found on web profile";
  s7.screenshot = "e2e/web-profile-status.png";
  s7.duration = Date.now() - t;

  // --- Verify on Android ---
  const s8 = step("Open profile on Android");
  t = Date.now();
  phone.openUrl(profileUrl);
  await phone.wait(8000);
  s8.status = "pass";
  s8.duration = Date.now() - t;

  const s9 = step("Verify status text on phone screen");
  t = Date.now();
  const foundStatus = await phone.waitForText(STATUS_TEXT, 15000);
  phone.screenshot("e2e/android-profile-status.png");
  s9.status = foundStatus ? "pass" : "fail";
  s9.detail = foundStatus
    ? `"${STATUS_TEXT}" found in UI hierarchy`
    : "Status text not found on phone screen";
  s9.screenshot = "e2e/android-profile-status.png";
  s9.duration = Date.now() - t;

  await phone.wait(3000);

  // --- Cleanup: clear status ---
  const s10 = step("Clear status");
  try {
    await page.goto(profileUrl, {
      waitUntil: "domcontentloaded",
      timeout: 15000,
    });
    await page.waitForTimeout(2000);
    await openStatusDialog(page);
    const clearBtn = page.locator('button:has-text("Clear status")');
    if ((await clearBtn.count()) > 0) {
      await clearBtn.click();
      await page.waitForTimeout(1000);
    }
    s10.status = "pass";
  } catch {
    s10.status = "skip";
    s10.detail = "Could not clear automatically — clear manually on GitHub";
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
  result.steps.push({
    name: "Unexpected error",
    status: "fail",
    detail: String(err),
  });
  writeAndOpenReport(result);
  process.exit(1);
});
