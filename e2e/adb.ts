/**
 * ADB helpers for interacting with the connected Android device.
 */

import { execSync, spawn, type ChildProcess } from "child_process";

function adb(command: string): string {
  return execSync(`adb ${command}`, { encoding: "utf-8" }).trim();
}

/** List connected device IDs. */
export function listDevices(): string[] {
  const output = adb("devices");
  return output
    .split("\n")
    .slice(1)
    .filter((line) => line.includes("device"))
    .map((line) => line.split("\t")[0]);
}

/** Launch an app by package name. */
export function launchApp(packageName: string): void {
  adb(
    `shell monkey -p ${packageName} -c android.intent.category.LAUNCHER 1`
  );
}

/** Open a URL on the device (opens in default browser or matching app). */
export function openUrl(url: string): void {
  adb(
    `shell am start -a android.intent.action.VIEW -d '${url}'`
  );
}

/** Open a URL forcing a specific app package. */
export function openUrlInApp(url: string, packageName: string): void {
  adb(
    `shell am start -a android.intent.action.VIEW -d '${url}' -p ${packageName}`
  );
}

/** Tap at screen coordinates. */
export function tap(x: number, y: number): void {
  adb(`shell input tap ${x} ${y}`);
}

/** Swipe from (x1,y1) to (x2,y2) over durationMs. */
export function swipe(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  durationMs = 300
): void {
  adb(`shell input swipe ${x1} ${y1} ${x2} ${y2} ${durationMs}`);
}

/** Type text on the device. */
export function typeText(text: string): void {
  // Escape spaces for adb shell input
  const escaped = text.replace(/ /g, "%s");
  adb(`shell input text '${escaped}'`);
}

/** Press a key (e.g. KEYCODE_HOME, KEYCODE_BACK). */
export function pressKey(keycode: string): void {
  adb(`shell input keyevent ${keycode}`);
}

/** Take a screenshot and pull it to a local path. */
export function screenshot(localPath: string): void {
  const remotePath = "/sdcard/e2e_screenshot.png";
  adb(`shell screencap -p ${remotePath}`);
  adb(`pull ${remotePath} ${localPath}`);
  adb(`shell rm ${remotePath}`);
}

/** Get the currently focused activity. */
export function currentActivity(): string {
  try {
    return adb(
      "shell dumpsys activity activities | grep -E 'mResumedActivity|mCurrentFocus'"
    );
  } catch {
    return "(unable to detect current activity)";
  }
}

/** Wait for a given duration in ms. */
export function wait(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

/**
 * Dump the current UI hierarchy as XML text.
 * Uses uiautomator to capture all visible text/elements on screen.
 */
export function dumpUi(): string {
  const remotePath = "/sdcard/e2e_uidump.xml";
  adb(`shell uiautomator dump ${remotePath}`);
  const xml = adb(`shell cat ${remotePath}`);
  adb(`shell rm ${remotePath}`);
  return xml;
}

/**
 * Check if specific text is visible on the screen.
 * Uses uiautomator dump to inspect the UI hierarchy.
 */
export function isTextOnScreen(text: string): boolean {
  const xml = dumpUi();
  return xml.includes(text);
}

/**
 * Wait until text appears on screen, with a timeout.
 * Returns true if found, false if timed out.
 */
export async function waitForText(
  text: string,
  timeoutMs = 10000,
  pollMs = 1000
): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (isTextOnScreen(text)) return true;
    await wait(pollMs);
  }
  return false;
}

let scrcpyProcess: ChildProcess | null = null;

function getScreenWidth(): number {
  try {
    // macOS: parse resolution from system_profiler, divide by 2 for Retina logical pixels
    const out = execSync("system_profiler SPDisplaysDataType", {
      encoding: "utf-8",
    });
    const match = out.match(/Resolution:\s+(\d+)\s*x\s*(\d+)/);
    if (match) {
      const physicalWidth = parseInt(match[1], 10);
      // Retina displays report physical pixels; logical is roughly half
      return physicalWidth > 3000 ? Math.round(physicalWidth / 2) : physicalWidth;
    }
  } catch {
    // ignore
  }
  return 1920; // safe fallback
}

/**
 * Start screen mirroring + recording using scrcpy.
 * Positions the window on the right edge of the screen.
 */
export function startScreenRecord(outputPath: string): void {
  const screenWidth = getScreenWidth();
  // Place the window at ~80% from the left, leaving room for the phone mirror
  const windowX = Math.round(screenWidth * 0.75);

  scrcpyProcess = spawn(
    "scrcpy",
    [
      "--record", outputPath,
      "--no-audio",
      "--always-on-top",
      "--window-x", String(windowX),
      "--window-y", "50",
    ],
    { stdio: "ignore" }
  );
}

/** Stop screen recording. */
export function stopScreenRecord(): void {
  if (scrcpyProcess) {
    scrcpyProcess.kill("SIGINT");
    scrcpyProcess = null;
  }
}
