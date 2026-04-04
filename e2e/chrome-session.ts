/**
 * Launches a SEPARATE Chrome instance with a snapshot of your profile,
 * so your main Chrome stays open and untouched.
 *
 * Cookies/logins are copied from your real profile into a temp directory.
 */

import { chromium, type Browser, type BrowserContext } from "playwright";
import { spawn, execSync, type ChildProcess } from "child_process";
import { mkdtempSync, cpSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";

const CHROME_PATH =
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const CHROME_USER_DATA =
  `${process.env.HOME}/Library/Application Support/Google/Chrome`;
const DEBUG_PORT = 9222;

let chromeProcess: ChildProcess | null = null;
let tempProfileDir: string | null = null;

/**
 * Copies the essential profile data (cookies, logins, local storage)
 * into a temp directory so we don't lock the real profile.
 */
function cloneProfile(): string {
  const tmp = mkdtempSync(join(tmpdir(), "chrome-e2e-"));
  const src = join(CHROME_USER_DATA, "Default");
  const dst = join(tmp, "Default");

  console.log("   Copying profile data to temp dir...");

  // Copy only the files needed for sessions — not the whole multi-GB profile
  const essentialFiles = [
    "Cookies",
    "Login Data",
    "Web Data",
    "Preferences",
    "Secure Preferences",
    "Local State",
    "Bookmarks",
  ];

  // Copy top-level Local State
  try {
    cpSync(join(CHROME_USER_DATA, "Local State"), join(tmp, "Local State"));
  } catch {
    // non-critical
  }

  // Copy essential profile files
  execSync(`mkdir -p "${dst}"`);
  for (const f of essentialFiles) {
    try {
      cpSync(join(src, f), join(dst, f));
    } catch {
      // Some files might not exist, that's fine
    }
  }

  // Copy Local Storage and Session Storage directories
  for (const dir of ["Local Storage", "Session Storage", "IndexedDB"]) {
    try {
      cpSync(join(src, dir), join(dst, dir), { recursive: true });
    } catch {
      // non-critical
    }
  }

  return tmp;
}

/**
 * Launches a separate Chrome instance with a cloned profile.
 * Your main Chrome stays running — no restart needed.
 */
export async function launchChrome(): Promise<void> {
  tempProfileDir = cloneProfile();

  chromeProcess = spawn(
    CHROME_PATH,
    [
      `--remote-debugging-port=${DEBUG_PORT}`,
      `--user-data-dir=${tempProfileDir}`,
      "--no-first-run",
      "--no-default-browser-check",
    ],
    { stdio: "ignore", detached: true }
  );
  chromeProcess.unref();

  // Wait for Chrome to be ready
  for (let i = 0; i < 30; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/version`);
      if (res.ok) return;
    } catch {
      // not ready yet
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("Chrome did not start within 15 seconds");
}

/**
 * Connects Playwright to the running Chrome instance via CDP.
 */
export async function connectToChrome(): Promise<Browser> {
  const res = await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/version`);
  const data = (await res.json()) as { webSocketDebuggerUrl: string };
  return chromium.connectOverCDP(data.webSocketDebuggerUrl);
}

/**
 * Gets the default browser context (with your copied session data).
 */
export async function getSessionContext(): Promise<{
  browser: Browser;
  context: BrowserContext;
}> {
  const browser = await connectToChrome();
  const context = browser.contexts()[0];
  return { browser, context };
}

/**
 * Closes the test Chrome process and cleans up temp profile.
 */
export function closeChrome(): void {
  if (chromeProcess) {
    chromeProcess.kill();
    chromeProcess = null;
  }
  if (tempProfileDir) {
    try {
      execSync(`rm -rf "${tempProfileDir}"`, { stdio: "ignore" });
    } catch {
      // best effort cleanup
    }
    tempProfileDir = null;
  }
}
