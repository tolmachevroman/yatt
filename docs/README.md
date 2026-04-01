# YATT - Project Documentation

## Overview
YATT (Yet Another Testing Tool) is an integration testing orchestration platform for Android DPC (Device Policy Controller) testing. It provides a Next.js-based control dashboard that coordinates browser automation with real Android device testing.

## Feature List

### Phase 1: Core Infrastructure
- [ ] **ADB Integration**
  - [ ] Detect connected Android devices
  - [ ] Execute ADB commands (shell, logcat, package management)
  - [ ] Device status monitoring
  - [ ] USB connection health checks

- [ ] **Test Runner Foundation**
  - [ ] Job queue system for test orchestration
  - [ ] Test execution engine
  - [ ] Artifact collection (logs, screenshots, videos)
  - [ ] Test result storage and retrieval

- [ ] **Next.js Dashboard - Basic UI**
  - [ ] Connected devices view
  - [ ] Test job creation interface
  - [ ] Real-time test execution status
  - [ ] Basic artifact viewer

- [ ] **Playwright Integration**
  - [ ] Browser automation setup
  - [ ] Web app login flow (with 2FA support)
  - [ ] Action trigger automation

### Phase 2: Basic DPC Actions
- [ ] **LOCK_DEVICE Testing**
  - [ ] Trigger lock via web UI
  - [ ] Verify device lock via ADB
  - [ ] Correlate jobUid between web and device
  - [ ] Collect and display execution artifacts

- [ ] **Enrollment Flow**
  - [ ] Device enrollment automation
  - [ ] Enrollment verification
  - [ ] Policy application testing

- [ ] **Policy Management**
  - [ ] Policy change triggers
  - [ ] Policy verification on device
  - [ ] Policy rollback testing

### Phase 3: Advanced DPC Actions
- [ ] **RESET_PASSCODE_DEVICE**
  - [ ] Password reset flow automation
  - [ ] Credential confirmation handling
  - [ ] Post-reset unlock verification
  - [ ] Token activation state management

- [ ] **REBOOT_DEVICE**
  - [ ] Async reboot command handling
  - [ ] Device reconnection detection
  - [ ] Post-boot check-in verification

### Phase 4: Destructive Actions (Isolated)
- [ ] **ERASE_DEVICE**
  - [ ] Isolated test lane for destructive actions
  - [ ] Device wipe execution
  - [ ] Post-wipe re-enrollment validation
  - [ ] Factory reset recovery testing

### Phase 5: Reporting & Observability
- [ ] **Enhanced Reporting**
  - [ ] Allure or JUnit report generation
  - [ ] Daily summary reports for QA
  - [ ] Trend analysis and metrics
  - [ ] Failure categorization

- [ ] **Artifact Management**
  - [ ] Browser traces storage
  - [ ] Logcat snippet extraction
  - [ ] Screenshot/video archival
  - [ ] Artifact search and filtering

- [ ] **Notifications**
  - [ ] Test completion alerts
  - [ ] Failure notifications
  - [ ] Device connection issues

### Phase 6: Advanced Features
- [ ] **Multi-Device Support**
  - [ ] Parallel test execution
  - [ ] Device pool management
  - [ ] Load balancing across devices

- [ ] **2FA Automation**
  - [ ] TOTP secret integration (1Password/Vault)
  - [ ] Automated code generation
  - [ ] Manual checkpoint support

- [ ] **Appium Integration** (Optional)
  - [ ] UiAutomator2 driver setup
  - [ ] Deep phone UI automation
  - [ ] Gesture and interaction testing

## Roadmap

### Milestone 1: Foundation (Weeks 1-2)
**Goal:** Basic infrastructure for device detection and simple test execution

**Deliverables:**
- ADB integration working
- Basic Next.js UI showing connected devices
- Simple API route for triggering ADB commands
- Manual test execution capability

**Success Criteria:**
- Can detect Android device via ADB
- Can execute basic ADB commands from UI
- Can view command output in dashboard

---

### Milestone 2: First E2E Test (Weeks 3-4)
**Goal:** Complete end-to-end test for LOCK_DEVICE action

**Deliverables:**
- Playwright setup for web app automation
- LOCK_DEVICE test flow (web → device)
- ADB verification of lock state
- Basic artifact collection (logcat, timestamps)

**Success Criteria:**
- Can login to web app via Playwright
- Can trigger LOCK_DEVICE action
- Can verify device locked via ADB
- Can correlate jobUid between systems
- Artifacts are collected and viewable

---

### Milestone 3: Nightly Suite - Phase 1 (Weeks 5-6)
**Goal:** Automated nightly tests for core actions

**Deliverables:**
- Enrollment flow automation
- Policy change testing
- LOCK_DEVICE as part of suite
- Scheduled test execution
- Basic reporting

**Success Criteria:**
- All Phase 1 tests run automatically
- Test results stored and retrievable
- Daily summary report generated
- <80% flakiness rate

---

### Milestone 4: Advanced Actions (Weeks 7-8)
**Goal:** Support for password reset and reboot

**Deliverables:**
- RESET_PASSCODE_DEVICE flow
- REBOOT_DEVICE flow with reconnection
- Enhanced error handling
- Retry logic for transient failures

**Success Criteria:**
- Password reset works reliably
- Reboot detection is accurate
- Token activation state handled properly
- Actionable error messages on failures

---

### Milestone 5: Destructive Testing (Weeks 9-10)
**Goal:** Isolated testing for device wipe

**Deliverables:**
- Separate test lane for ERASE_DEVICE
- Manual gate/approval mechanism
- Re-enrollment validation
- Safety checks and confirmations

**Success Criteria:**
- ERASE_DEVICE never runs in standard suite
- Manual trigger requires explicit confirmation
- Post-wipe re-enrollment automated
- Recovery process documented

---

### Milestone 6: Production-Ready (Weeks 11-12)
**Goal:** Polish, observability, and team onboarding

**Deliverables:**
- Comprehensive reporting (Allure)
- Enhanced artifact management
- Multi-device support
- Team documentation and training
- CI/CD integration (for nightly runs)

**Success Criteria:**
- All tests documented and maintainable
- Team can run tests independently
- Nightly runs are stable (<5% flake rate)
- Actionable daily reports delivered to QA

---

## Technical Stack

### Core Technologies
- **Next.js 16** - UI and API backend
- **TypeScript** - Type safety across the stack
- **Tailwind CSS 4** - Styling
- **Node.js** - Runtime for orchestration

### Testing & Automation
- **Playwright** - Browser automation
- **ADB CLI** - Android device control
- **Appium** (optional) - Advanced device UI automation

### Reporting & Storage
- **Allure** or **JUnit** - Test reporting
- **File system / S3** - Artifact storage
- **SQLite / PostgreSQL** - Test results database (future)

### DevOps
- **Git** - Version control
- **npm** - Package management
- **Cron / GitHub Actions** - Scheduled nightly runs

---

## Development Guidelines

### Device Management
- One device per runner process
- Dedicated test devices only
- Stable USB connections required
- Device state reset between tests

### Error Handling
- Retry only transport/timeout errors
- Never retry logic assertion failures
- Surface actionable error messages
- Maintain detailed failure logs

### Test Design Principles
- Deterministic checks over visual verification
- State assertions via ADB/logcat
- Explicit expectations per action
- No silent failures

### 2FA Strategy
- Prefer TOTP generation over app automation
- Support manual checkpoints if needed
- Secure secret storage (Vault/1Password)
- Never hardcode credentials

---

## Getting Started

1. **Prerequisites**
   - Android device with USB debugging enabled
   - ADB installed and in PATH
   - Node.js 18+ installed
   - Test web app credentials

2. **Setup**
   ```bash
   npm install
   npm run dev
   ```

3. **Connect Device**
   - Connect Android device via USB
   - Verify with `adb devices`
   - Device should appear in dashboard

4. **Run First Test**
   - Configure test in UI
   - Trigger execution
   - Monitor progress in dashboard
   - View artifacts after completion

---

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md) for development guidelines and contribution process.

## License

TBD
