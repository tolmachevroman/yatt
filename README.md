# YATT - Yet Another Testing Tool

DPC Integration Testing MVP - A Next.js-based control dashboard for Android DPC integration testing.

## DPC Integration Testing - MVP Notes

### Context
Mobile team needs nightly-style integration coverage where actions in web app eventually affect Android DPC behavior (enrollment, policies, device actions).

### Key constraints
- Frontend/backend team bandwidth for dedicated API test suite is limited.
- 2FA is enforced for login/actions.
- Team is cross-platform (macOS + Windows).
- Destructive actions (wipe/reboot/password reset) should not run in PR checks.

### Recommendation summary
- Use **nightly local/runner-based E2E** first (not PR CI).
- Drive web interactions with browser automation and verify device-side results via ADB/log checks.
- Keep destructive flows in a separate nightly lane/manual gate.

### Additional observations from discussion
- QA expectation should be explicit per action:
  - `LOCK_DEVICE`: lock immediately, no credential change.
  - `RESET_PASSCODE_DEVICE`: after successful reset, lock immediately, and unlock should require the backend-provided password.
  - `REBOOT_DEVICE`: command is async; success is inferred from device reconnect + post-boot check-in.
  - `ERASE_DEVICE`: destructive; must run in isolated lane/device and validate re-enrollment lifecycle separately.
- For password reset on modern Android, token activation/credential-confirmation state can block immediate reset.
- If token activation is pending, the test flow should surface an actionable prompt (or explicit step), not silently fail.
- For nightly reliability, prefer deterministic checks (state/log assertions) over pure visual/UI checks.

### 2FA guidance
- Preferred: test account with TOTP secret stored securely (Vault/1Password Secrets Automation), generate code in script.
- Avoid: OCR/tap automation inside authenticator app (fragile and policy-risky).
- If forced initially, support manual confirmation pause in script (human-in-the-loop), then automate rest.

### About full phone+browser automation on QA laptops
- Technically possible to automate browser plus connected phone controls from a QA laptop.
- Practical caveat: high fragility and maintenance cost if authenticator app interactions are automated directly.
- Better compromise for MVP: automate browser + ADB verification, and keep 2FA as TOTP generation or a manual checkpoint.

### Next.js + physical phone integration (important)
- A `Next.js` app can serve as a **control dashboard**, but it should **not directly control the phone from browser code**.
- Real phone automation should run in a backend/agent process on the host machine using ADB/Appium.
- Recommended architecture:
  1. **Next.js UI**: start/stop tests, configure scenarios, view artifacts.
  2. **Next.js API routes / backend service**: queue and orchestrate jobs.
  3. **Runner agent** (Node/Python): executes Playwright + ADB/Appium steps.
  4. **Physical device** connected via USB/TCP ADB to the runner host.
- Why: browser-only device control is limited/unreliable for robust automation.

### MVP tech stack (cross-platform)
1. **Node.js + TypeScript** as orchestrator runtime.
2. **Playwright** for web UI automation.
3. **ADB CLI** for Android verification/actions (`adb shell`, `logcat`, package/activity checks).
4. Optional for deeper phone UI automation: **Appium** (UiAutomator2 driver).
5. **Allure** or JUnit reports + archived logs/screenshots/videos.

### Why this stack
- Works on Windows and macOS.
- Mature ecosystem and easy onboarding for QA/dev.
- Can start simple (Playwright + ADB) and add Appium only when needed.

### Suggested MVP flow
1. Open web app, login (with TOTP/manual 2FA checkpoint).
2. Trigger one device action (start with LOCK_DEVICE).
3. Verify on phone via ADB/logcat that action was received and applied.
4. Collect artifacts (browser trace, logcat snippet, timestamps, jobUid correlation).

### Nightly rollout (phased)
- Phase 1: enrollment + policy change + LOCK_DEVICE.
- Phase 2: RESET_PASSCODE_DEVICE + REBOOT_DEVICE.
- Phase 3: ERASE_DEVICE + post-wipe re-enrollment validation.

### Operational notes
- Use dedicated test devices and stable USB ports.
- One device per runner process to reduce flakiness.
- Add retries only for transport/timeouts, not for logic assertions.
- Maintain a single high-signal daily report for QA.

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!
