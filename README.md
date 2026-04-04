# YATT - Yet Another Testing Tool

Cross-platform integration testing that bridges a desktop Chrome session with a physical Android device via ADB. Set something on the web, verify it appeared on the phone — automatically.

## How it works

1. **Playwright** connects to a cloned copy of your real Chrome profile (preserving logins, cookies, 2FA sessions) via CDP.
2. **ADB** interacts with a connected Android phone — opens URLs, launches apps, reads on-screen text via `uiautomator`.
3. **scrcpy** mirrors the phone screen (always-on-top, positioned to the right) and records video.
4. An **HTML report** is generated with pass/fail per step, embedded screenshots, and a link to the recording — then opened automatically.

No web server, no React UI, no backend — just standalone TypeScript scripts orchestrating Chrome + phone from the terminal.

## Prerequisites

- **Node.js** >= 18
- **Google Chrome** installed with an active logged-in session
- **Android phone** connected via USB with USB debugging enabled
- **ADB** (`brew install --cask android-platform-tools`)
- **scrcpy** (`brew install scrcpy`) — for screen mirroring and recording

## Quick start

```bash
npm install
npm test
```

This runs the status test: sets a GitHub profile status in Chrome, then verifies it appears on the phone. A report opens in your browser when done.

## What the test does

1. Detects your GitHub username from the logged-in session
2. Launches a separate Chrome instance with your cloned profile
3. Opens your GitHub profile and sets a status message
4. Verifies the status appears on the web profile
5. Opens the same profile URL on the Android phone
6. Reads the phone's UI hierarchy to assert the status text is visible
7. Clears the status and generates an HTML report

## Project structure

```
e2e/
  chrome-session.ts   # Chrome launch + Playwright CDP connection
  adb.ts              # ADB helpers: apps, URLs, tap/swipe, screenshots, UI text search, scrcpy
  status-test.ts      # Main integration test
  report.ts           # HTML report generator with embedded screenshots
```

## Key design decisions

- **Cloned profile**: Chrome is launched with a copy of your user data dir so your main browser stays open and untouched.
- **No deep links**: Verification uses `uiautomator dump` to read actual text on the phone screen, not intent-based assertions.
- **Dynamic screen positioning**: scrcpy window placement adapts to your screen resolution.
- **Artifact cleanup**: previous screenshots, recordings, and reports are deleted at the start of each run.
- **No hardcoded usernames**: the test auto-detects the logged-in GitHub user.

## 2FA guidance

- The cloned Chrome profile preserves your session cookies, so 2FA-protected sites work without re-authentication.
- For test accounts, prefer TOTP secrets stored securely and generated in-script.
- Avoid automating authenticator app interactions directly (fragile and policy-risky).

## Adding new tests

Create a new file in `e2e/` following the pattern in `status-test.ts`:

1. Import `chrome-session`, `adb`, and `report` modules
2. Define steps with `step()` — each gets a name, status, optional screenshot and duration
3. Use `phone.waitForText("expected text")` to assert on-screen content
4. Call `writeAndOpenReport(result)` at the end
