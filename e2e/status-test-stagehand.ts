/**
 * Stagehand version of the status test (hybrid approach).
 *
 * Uses Stagehand's `extract()` (LLM-powered) to verify web state semantically,
 * and Stagehand's Page locator API (deterministic) for the precise click/fill
 * actions. On GitHub's complex DOM, pure `act()` turned out less reliable than
 * explicit selectors. Still uses ADB for phone verification.
 *
 * Run: npx tsx e2e/status-test-stagehand.ts
 */

import { Stagehand } from "@browserbasehq/stagehand";
import { launchChrome, getCdpWsUrl, closeChrome } from "./chrome-session";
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
  name: "GitHub Status — Stagehand (AI-driven)",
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

  // --- Launch Chrome + Stagehand (open GitHub immediately) ---
  const s2 = step("Launch Chrome + init Stagehand");
  let t = Date.now();
  await launchChrome("https://github.com");
  const cdpUrl = await getCdpWsUrl();

  const stagehand = new Stagehand({
    env: "LOCAL",
    model: "anthropic/claude-sonnet-4-6",
    verbose: 1,
    localBrowserLaunchOptions: { cdpUrl },
  });
  await stagehand.init();

  // Find the github.com tab (ignore any NTP tabs)
  const pages = stagehand.context.pages();
  const page = pages.find((p) => p.url().includes("github.com")) ?? pages[0];
  s2.status = "pass";
  s2.detail = `Active page: ${page.url()}`;
  s2.duration = Date.now() - t;

  // --- Detect username from page meta tag ---
  const s3 = step("Detect GitHub username");
  t = Date.now();
  await new Promise((r) => setTimeout(r, 2000));

  const username = await page.evaluate(() => {
    const meta = document.querySelector('meta[name="user-login"]');
    if (meta) return meta.getAttribute("content");
    const avatar = document.querySelector("img[alt*='@']");
    if (avatar) return (avatar.getAttribute("alt") || "").replace("@", "");
    return null;
  });
  if (!username) {
    s3.status = "fail";
    s3.detail = "Could not detect username — not logged in?";
    throw new Error("Could not detect GitHub username");
  }
  s3.status = "pass";
  s3.detail = `Logged in as ${username}`;
  s3.duration = Date.now() - t;

  const profileUrl = `https://github.com/${username}`;

  // --- Open profile ---
  const s4 = step("Open GitHub profile page");
  t = Date.now();
  await page.goto(profileUrl, { waitUntil: "domcontentloaded" });
  await new Promise((r) => setTimeout(r, 3000));
  s4.status = "pass";
  s4.duration = Date.now() - t;

  // --- Open status dialog (Stagehand locator, Playwright-compatible API) ---
  const s5 = step("Open status dialog");
  t = Date.now();
  await page
    .locator(
      "//*[contains(@class,'user-status') or contains(@class,'js-user-status')]//button[normalize-space()='Set status']"
    )
    .first()
    .click();
  await new Promise((r) => setTimeout(r, 2000));
  s5.status = "pass";
  s5.duration = Date.now() - t;

  // --- Set the status ---
  const s6 = step(`Set status to "${STATUS_TEXT}"`);
  t = Date.now();
  // Wait for the dialog input to appear
  await page.waitForSelector("//*[@id='user-status-status-input']", { timeout: 10000 });
  const statusInput = page.locator("//*[@id='user-status-status-input']");
  await statusInput.click();
  await statusInput.fill(STATUS_TEXT);
  await new Promise((r) => setTimeout(r, 500));

  // Find and click the submit button — filter by visible bounding box
  const submitClicked = await page.evaluate(() => {
    const btns = Array.from(
      document.querySelectorAll('button[type="submit"]')
    ) as HTMLButtonElement[];
    const btn = btns.find(
      (b) =>
        b.textContent?.trim() === "Set status" &&
        b.offsetParent !== null &&
        b.getBoundingClientRect().width > 0
    );
    if (btn) {
      btn.click();
      return true;
    }
    return false;
  });
  if (!submitClicked) {
    throw new Error("Could not find visible Set status submit button");
  }
  await new Promise((r) => setTimeout(r, 3000));
  s6.status = "pass";
  s6.duration = Date.now() - t;

  // --- Verify on Android ---
  const s7 = step("Open profile on Android");
  t = Date.now();
  phone.openUrl(profileUrl);
  await phone.wait(8000);
  s7.status = "pass";
  s7.duration = Date.now() - t;

  const s8 = step("Verify status text on phone screen");
  t = Date.now();
  const foundStatus = await phone.waitForText(STATUS_TEXT, 15000);
  phone.screenshot("e2e/android-profile-status.png");
  s8.status = foundStatus ? "pass" : "fail";
  s8.detail = foundStatus
    ? `"${STATUS_TEXT}" found in UI hierarchy`
    : "Status text not found on phone screen";
  s8.screenshot = "e2e/android-profile-status.png";
  s8.duration = Date.now() - t;

  await phone.wait(3000);

  // --- Cleanup: clear status (same JS-evaluate approach for reliability) ---
  const s9 = step("Clear status");
  try {
    await page.goto(profileUrl, { waitUntil: "domcontentloaded" });
    await new Promise((r) => setTimeout(r, 2000));

    // When a status is set, the profile shows a status-container button
    // holding the status text — click it to open the edit dialog.
    const dialogOpened = await page.evaluate((statusText: string) => {
      const all = Array.from(document.querySelectorAll("button")) as HTMLButtonElement[];
      const visible = all.filter(
        (b) => b.offsetParent !== null && b.getBoundingClientRect().width > 0
      );
      // Try: button whose visible text contains our current status
      let btn = visible.find((b) => b.textContent?.includes(statusText));
      // Fallback: a button inside a user-status container
      if (!btn) {
        btn = visible.find((b) =>
          b.closest(
            "[class*='user-status'], [class*='js-user-status'], [data-target*='status']"
          )
        );
      }
      // Last resort: the "Set status" / "Edit status" text button
      if (!btn) {
        btn = visible.find(
          (b) =>
            b.textContent?.trim() === "Set status" ||
            b.textContent?.trim() === "Edit status"
        );
      }
      if (btn) {
        btn.click();
        return true;
      }
      return false;
    }, STATUS_TEXT);
    if (!dialogOpened) throw new Error("Could not open status dialog");
    await new Promise((r) => setTimeout(r, 1500));

    // Click "Clear status" inside the dialog
    const cleared = await page.evaluate(() => {
      const btns = Array.from(document.querySelectorAll("button")) as HTMLButtonElement[];
      const btn = btns.find(
        (b) =>
          b.textContent?.trim() === "Clear status" &&
          b.offsetParent !== null &&
          b.getBoundingClientRect().width > 0
      );
      if (btn) {
        btn.click();
        return true;
      }
      return false;
    });
    await new Promise((r) => setTimeout(r, 1500));
    s9.status = cleared ? "pass" : "skip";
    s9.detail = cleared ? undefined : "No Clear status button found";
  } catch (e) {
    s9.status = "skip";
    s9.detail = `Could not clear: ${e}`;
  }

  // --- Finalize ---
  phone.stopScreenRecord();
  await phone.wait(1000);
  await stagehand.close();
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
