# MVP Test Setup

## Using Public Services for Initial Validation

For the MVP, we'll use existing web + Android app pairs to validate the orchestration infrastructure before integrating with actual DPC systems.

## Recommended Services

### 1. Google Keep (Recommended for MVP)
**Why:** Simple, reliable, instant sync, easy to verify

**Test Flow:**
1. **Web Action**: Create a note with specific title/content via Playwright
2. **Android Verification**: Use ADB to verify note appears in Keep app
   - Check via `adb shell dumpsys activity` for Keep activity
   - Use `adb shell am start` to launch Keep
   - Verify via UI Automator dump or accessibility service
   - Alternative: Check Keep's data directory for note existence

**Sample Test Case:**
```typescript
// Playwright: Create note on web
await page.goto('https://keep.google.com');
await page.click('[aria-label="Take a note..."]');
await page.fill('input', 'Test Note ' + timestamp);
await page.press('input', 'Enter');

// ADB: Verify on device
const noteExists = await verifyKeepNote(deviceId, 'Test Note ' + timestamp);
```

---

### 2. Google Tasks
**Why:** Clean API, simple verification, checkbox states easy to check

**Test Flow:**
1. **Web Action**: Create task via web UI
2. **Android Verification**: Verify task in Tasks app via ADB
   - Check task list via app data
   - Verify task completion state
   - Check notifications if enabled

---

### 3. Google Calendar
**Why:** Time-based events, good for testing async behavior

**Test Flow:**
1. **Web Action**: Create calendar event
2. **Android Verification**: Verify event in Calendar app
   - Check via calendar provider content URI
   - Verify notification appears
   - Check event in `content://com.android.calendar/events`

**ADB Command Example:**
```bash
adb shell content query --uri content://com.android.calendar/events \
  --projection "title:description:dtstart" \
  --where "title='Test Event'"
```

---

## Implementation Priority

### Phase 0: Validate Infrastructure
**Goal:** Prove Playwright + ADB coordination works

**Service:** Google Keep (simplest)

**Test Cases:**
1. ✅ Create note on web → Verify on Android
2. ✅ Update note on web → Verify update on Android  
3. ✅ Delete note on web → Verify deletion on Android
4. ✅ Archive note on web → Verify archived state on Android

**Success Criteria:**
- Full E2E test runs without manual intervention
- jobUid correlation works (timestamp/unique ID)
- Artifacts collected (browser trace, logcat, screenshots)
- Results displayed in dashboard

---

## ADB Verification Strategies

### Strategy 1: App Activity State
Check if Keep is running and focused:
```bash
adb shell dumpsys window | grep -E 'mCurrentFocus|mFocusedApp'
```

### Strategy 2: Package Data Inspection
Check app's shared preferences or databases:
```bash
# List Keep data
adb shell run-as com.google.android.keep ls /data/data/com.google.android.keep/

# Pull database for inspection (rooted or debuggable builds)
adb pull /data/data/com.google.android.keep/databases/
```

### Strategy 3: UI Automator Dump
Capture UI hierarchy and search for elements:
```bash
adb shell uiautomator dump /sdcard/window_dump.xml
adb pull /sdcard/window_dump.xml
# Parse XML to find note title
```

### Strategy 4: Accessibility Service (Most Reliable)
Use Android's accessibility service to read screen content:
```bash
# Enable accessibility service
adb shell settings put secure enabled_accessibility_services \
  com.example.testservice/com.example.TestAccessibilityService

# Query for specific text
adb shell am broadcast -a com.example.FIND_TEXT \
  --es text "Test Note 12345"
```

### Strategy 5: Content Provider (Most Direct for Calendar)
Query Android's content providers:
```bash
adb shell content query --uri content://com.android.calendar/events \
  --projection "title"
```

**Recommended for MVP:** Strategy 3 (UI Automator Dump) - good balance of simplicity and reliability

---

## Test Account Setup

### Requirements
1. **Google Account** for testing (dedicated test account recommended)
2. **2FA Handling**:
   - Option A: TOTP secret in environment variable
   - Option B: Manual 2FA checkpoint in script (for MVP)
   - Option C: App password (if supported)

### Environment Variables
```bash
GOOGLE_TEST_EMAIL=test@example.com
GOOGLE_TEST_PASSWORD=secure_password
GOOGLE_TEST_TOTP_SECRET=base32_secret_here  # Optional
```

---

## Device Requirements

### Minimum Setup
- Android device with USB debugging enabled
- Google Play Services installed (GMS phone)
- Keep/Tasks/Calendar app installed and signed in
- Stable USB connection to test machine

### Device Preparation
```bash
# Enable USB debugging
Settings → About Phone → Tap Build Number 7 times
Settings → Developer Options → USB Debugging → Enable

# Verify ADB connection
adb devices

# Install Keep if not present
adb install com.google.android.keep.apk
# OR
adb shell pm install-existing com.google.android.keep
```

---

## Sample Test Scenario

### Test: Create Keep Note E2E

**Steps:**
1. Dashboard: Click "Run Test" → "Create Keep Note"
2. Backend: Queue test job with unique ID
3. Runner: Launch Playwright
4. Playwright: Login to keep.google.com (handle 2FA)
5. Playwright: Create note with title "Test_${jobId}"
6. Playwright: Wait for sync indicator
7. ADB: Launch Keep app on device
8. ADB: Dump UI hierarchy
9. ADB: Search for "Test_${jobId}" in dump
10. Runner: Collect artifacts (traces, logcat, screenshots)
11. Backend: Update job status to "passed" or "failed"
12. Dashboard: Display results with artifacts

**Expected Duration:** ~30 seconds

**Artifacts Collected:**
- Playwright trace
- Logcat snippet (filtered for Keep package)
- UI dump XML
- Screenshots (web and device)
- Execution timeline

---

## Migration Path to DPC

Once the infrastructure is proven with Keep/Tasks/Calendar:

1. **Replace Web Target**: Switch from keep.google.com to DPC admin console
2. **Replace Android App**: Switch from Keep app to Test DPC app
3. **Update Verification**: Replace UI dump with DPC-specific checks
4. **Add DPC Actions**: Lock, password reset, reboot, etc.

The orchestration, artifact collection, and dashboard remain the same.

---

## Next Steps

1. [ ] Set up test Google account
2. [ ] Create basic Playwright script for Keep login
3. [ ] Create ADB utility for UI dump parsing
4. [ ] Build simple test runner to coordinate both
5. [ ] Display results in Next.js dashboard
