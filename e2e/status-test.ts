/**
 * Integration test: Set GitHub profile status via web UI, verify it in the GitHub Android app.
 *
 * Run: npx tsx e2e/status-test.ts
 */

import { launchChrome, getSessionContext, closeChrome } from "./chrome-session";
import * as phone from "./adb";

const STATUS_TEXT = "Working on cross-platform testing";
const RECORDING_PATH = "e2e/recording-status.mp4";

async function main() {
  console.log("=== E2E: Set GitHub status, verify on Android ===\n");

  const devices = phone.listDevices();
  if (devices.length === 0) throw new Error("No Android device connected!");
  console.log(`Phone: ${devices[0]}\n`);

  // Start recording (always on top for screencasting)
  console.log("1. Starting screen mirror & recording...");
  phone.startScreenRecord(RECORDING_PATH);
  await phone.wait(2000);

  // Launch Chrome
  console.log("2. Launching Chrome...");
  await launchChrome();
  const { browser, context } = await getSessionContext();
  const page = await context.newPage();

  // --- Set status via profile page UI ---
  console.log("3. Opening profile page...");
  await page.goto("https://github.com/tolmachevroman", {
    waitUntil: "domcontentloaded",
    timeout: 15000,
  });
  await page.waitForTimeout(3000);

  console.log("4. Opening status dialog...");
  // Handle both "Set status" (no status) and clicking existing status text (has status)
  const setBtn = page.locator("button:has-text('Set status')").first();
  const statusArea = page.locator("[data-team-hovercards-enabled] .user-status-container button, .js-user-status-container button").first();
  if ((await setBtn.count()) > 0 && (await setBtn.boundingBox())) {
    await setBtn.click();
  } else if ((await statusArea.count()) > 0) {
    await statusArea.click();
  } else {
    // Try clicking any element near the status area on the profile
    await page.locator("button").filter({ hasText: /status/i }).first().click();
  }
  await page.waitForTimeout(2000);

  console.log(`5. Typing status: "${STATUS_TEXT}"...`);
  const statusInput = page.locator("#user-status-status-input");
  await statusInput.clear();
  await statusInput.fill(STATUS_TEXT);
  await page.waitForTimeout(500);

  // Submit the status form
  const submitBtn = page.locator(
    'button[type="submit"]:has-text("Set status")'
  );
  await submitBtn.click();
  await page.waitForTimeout(3000);
  console.log("   Status set!\n");

  // Verify on web
  await page.reload({ waitUntil: "domcontentloaded", timeout: 15000 });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: "e2e/web-profile-status.png" });
  const webStatusOk = (await page.locator(`text=${STATUS_TEXT}`).count()) > 0;
  console.log(
    webStatusOk
      ? `   PASS: Status visible on web profile`
      : "   WARN: Status not visible on web (check screenshot)"
  );

  // --- Verify on Android ---
  console.log("\n6. Opening profile on Android...");
  phone.openUrl("https://github.com/tolmachevroman");
  await phone.wait(8000);

  console.log("7. Checking for status text on phone...");
  const foundStatus = await phone.waitForText(STATUS_TEXT, 15000);
  const screenshotApp = "e2e/android-profile-status.png";
  phone.screenshot(screenshotApp);
  console.log(`   Screenshot: ${screenshotApp}`);
  console.log(
    foundStatus
      ? `   PASS: Status "${STATUS_TEXT}" found on phone!`
      : "   Status not found via text search. Check screenshot."
  );

  await phone.wait(3000);

  // --- Cleanup: clear the status ---
  console.log("\n8. Clearing status...");
  try {
    await page.goto("https://github.com/tolmachevroman", {
      waitUntil: "domcontentloaded",
      timeout: 15000,
    });
    await page.waitForTimeout(2000);

    // Click the status area (it shows the current status text, which is a button)
    const statusBtn = page.locator(`text=${STATUS_TEXT}`).first();
    await statusBtn.click({ timeout: 5000 });
    await page.waitForTimeout(1000);

    const clearBtn = page.locator('button:has-text("Clear status")');
    if ((await clearBtn.count()) > 0) {
      await clearBtn.click();
      await page.waitForTimeout(1000);
    }
    console.log("   Status cleared.");
  } catch {
    console.log("   Could not clear status automatically. Clear it manually on GitHub.");
  }

  // Stop recording & cleanup
  console.log("\n9. Stopping recording...");
  phone.stopScreenRecord();
  await phone.wait(1000);
  await page.close();
  await browser.close();
  closeChrome();

  console.log(`\n=== Test ${foundStatus && webStatusOk ? "PASSED" : "FAILED"} ===`);
  console.log(`Recording: ${RECORDING_PATH}`);

  if (!foundStatus || !webStatusOk) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("Test failed:", err);
  phone.stopScreenRecord();
  closeChrome();
  process.exit(1);
});
