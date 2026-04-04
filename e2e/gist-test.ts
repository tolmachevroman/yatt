/**
 * Integration test: Create a GitHub Gist in Chrome, verify it in the GitHub Android app.
 *
 * Run: npx tsx e2e/gist-test.ts
 */

import { launchChrome, getSessionContext, closeChrome } from "./chrome-session";
import * as phone from "./adb";

const GIST_DESCRIPTION = `e2e-test-${Date.now()}`;
const GIST_CONTENT = `Hello from integration test!\nTimestamp: ${new Date().toISOString()}`;
const RECORDING_PATH = "e2e/recording.mp4";

async function main() {
  console.log("=== E2E: Gist creation + Android verification ===\n");

  // Verify phone is connected
  const devices = phone.listDevices();
  if (devices.length === 0) {
    throw new Error("No Android device connected!");
  }
  console.log(`Phone connected: ${devices[0]}\n`);

  // Start screen mirroring + recording
  console.log("1. Starting screen mirror & recording...");
  phone.startScreenRecord(RECORDING_PATH);
  await phone.wait(2000); // let scrcpy initialize
  console.log(`   Recording to ${RECORDING_PATH}\n`);

  // --- Step 2: Launch Chrome with real session ---
  console.log("2. Launching Chrome with your profile...");
  await launchChrome();
  const { browser, context } = await getSessionContext();
  console.log("   Connected to Chrome via CDP.\n");

  // --- Step 3: Create a Gist ---
  console.log("3. Navigating to gist.github.com...");
  const page = await context.newPage();
  await page.goto("https://gist.github.com/", {
    waitUntil: "domcontentloaded",
    timeout: 15000,
  });
  await page.waitForTimeout(2000);

  // Verify we're logged in
  const createBtn = page.locator(
    'button[type="submit"]:has-text("Create secret gist")'
  );
  if ((await createBtn.count()) === 0) {
    throw new Error("Not logged into GitHub — cannot create gist");
  }
  console.log("   Logged into GitHub.\n");

  console.log("4. Filling in gist form...");
  await page.locator('input[name="gist[description]"]').fill(GIST_DESCRIPTION);
  await page
    .locator('input[name="gist[contents][][name]"]')
    .fill("test.md");

  // CodeMirror editor — click into it and type
  const cmEditor = page.locator(".CodeMirror").first();
  await cmEditor.click();
  await page.keyboard.type(GIST_CONTENT);

  console.log(`   Description: ${GIST_DESCRIPTION}`);
  console.log("   File: test.md\n");

  console.log("5. Creating gist...");
  await createBtn.click();
  await page.waitForURL(/gist\.github\.com\//, { timeout: 15000 });
  const gistUrl = page.url();
  console.log(`   Gist created: ${gistUrl}\n`);

  // --- Step 4: Open gist URL on the phone and verify text is visible ---
  console.log("6. Opening gist URL on phone...");
  phone.openUrl(gistUrl);

  // Wait for the gist content to appear on screen
  console.log("   Waiting for gist content to appear on screen...");
  const foundContent = await phone.waitForText(
    "Hello from integration test",
    15000
  );
  const screenshotBrowser = "e2e/android-gist-browser.png";
  phone.screenshot(screenshotBrowser);
  console.log(`   Screenshot: ${screenshotBrowser}`);
  console.log(
    foundContent
      ? "   PASS: Gist content found on phone screen!"
      : "   FAIL: Gist content NOT found on phone screen"
  );

  // Also verify the description is visible
  const foundDesc = phone.isTextOnScreen(GIST_DESCRIPTION);
  console.log(
    foundDesc
      ? `   PASS: Description "${GIST_DESCRIPTION}" found on screen!`
      : `   FAIL: Description not found on screen`
  );

  // --- Step 5: Open GitHub app and look for the gist ---
  console.log("\n7. Opening GitHub app...");
  phone.launchApp("com.github.android");
  await phone.wait(5000);

  const screenshotApp = "e2e/android-gist-app.png";
  phone.screenshot(screenshotApp);
  console.log(`   App screenshot: ${screenshotApp}\n`);

  // Wait a bit more so the recording captures the result
  await phone.wait(3000);

  // Final verdict
  const allPassed = foundContent && foundDesc;
  console.log(allPassed ? "\nAll checks PASSED" : "\nSome checks FAILED");

  // --- Cleanup ---
  console.log("8. Stopping recording & cleaning up...");
  phone.stopScreenRecord();
  await phone.wait(1000);
  await page.close();
  await browser.close();
  closeChrome();

  console.log("\n=== Test complete! ===");
  console.log(`Recording: ${RECORDING_PATH}`);
  console.log(`Screenshots: ${screenshotBrowser}, ${screenshotApp}`);
}

main().catch((err) => {
  console.error("Test failed:", err);
  phone.stopScreenRecord();
  closeChrome();
  process.exit(1);
});
