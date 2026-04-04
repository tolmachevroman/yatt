/**
 * Generates an HTML test report with embedded screenshots and links to recordings.
 * Opens it automatically in the default browser.
 */

import { writeFileSync, readFileSync, existsSync, readdirSync, unlinkSync } from "fs";
import { execSync } from "child_process";
import { resolve, join } from "path";

export interface TestStep {
  name: string;
  status: "pass" | "fail" | "skip";
  detail?: string;
  screenshot?: string; // path to screenshot file
  duration?: number; // ms
}

export interface TestResult {
  name: string;
  steps: TestStep[];
  recording?: string; // path to recording file
  startedAt: Date;
  finishedAt?: Date;
}

function imageToBase64(filePath: string): string | null {
  if (!existsSync(filePath)) return null;
  const data = readFileSync(filePath);
  const ext = filePath.endsWith(".png") ? "png" : "jpeg";
  return `data:image/${ext};base64,${data.toString("base64")}`;
}

function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

export function generateReport(result: TestResult): string {
  const duration = result.finishedAt
    ? result.finishedAt.getTime() - result.startedAt.getTime()
    : 0;
  const passed = result.steps.filter((s) => s.status === "pass").length;
  const failed = result.steps.filter((s) => s.status === "fail").length;
  const total = result.steps.length;
  const allPassed = failed === 0;

  const stepsHtml = result.steps
    .map((step) => {
      const icon =
        step.status === "pass" ? "&#10004;" : step.status === "fail" ? "&#10008;" : "&#8212;";
      const color =
        step.status === "pass" ? "#22c55e" : step.status === "fail" ? "#ef4444" : "#94a3b8";
      const screenshotHtml = step.screenshot
        ? (() => {
            const b64 = imageToBase64(step.screenshot);
            const absPath = resolve(step.screenshot);
            return b64
              ? `<div class="screenshot"><a href="file://${absPath}" target="_blank"><img src="${b64}" alt="${step.name}" /></a></div>`
              : "";
          })()
        : "";
      const durationHtml = step.duration
        ? `<span class="duration">${formatDuration(step.duration)}</span>`
        : "";

      return `
        <div class="step">
          <div class="step-header">
            <span class="icon" style="color:${color}">${icon}</span>
            <span class="step-name">${step.name}</span>
            ${durationHtml}
          </div>
          ${step.detail ? `<div class="step-detail">${step.detail}</div>` : ""}
          ${screenshotHtml}
        </div>`;
    })
    .join("\n");

  const recordingHtml = result.recording
    ? `<div class="recording">
        <h3>Screen Recording</h3>
        <video controls width="360" src="file://${resolve(result.recording)}"></video>
        <p><a href="file://${resolve(result.recording)}">Open recording</a></p>
      </div>`
    : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Test Report — ${result.name}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #0f172a; color: #e2e8f0; padding: 2rem; }
    .container { max-width: 900px; margin: 0 auto; }
    h1 { font-size: 1.5rem; margin-bottom: 0.5rem; }
    .summary { display: flex; gap: 1.5rem; margin: 1rem 0 2rem; padding: 1rem; background: #1e293b; border-radius: 8px; }
    .summary-item { text-align: center; }
    .summary-item .value { font-size: 1.8rem; font-weight: 700; }
    .summary-item .label { font-size: 0.75rem; text-transform: uppercase; color: #94a3b8; }
    .badge { display: inline-block; padding: 0.25rem 0.75rem; border-radius: 999px; font-weight: 600; font-size: 0.875rem; }
    .badge.pass { background: #166534; color: #86efac; }
    .badge.fail { background: #991b1b; color: #fca5a5; }
    .step { background: #1e293b; border-radius: 8px; padding: 1rem; margin-bottom: 0.75rem; }
    .step-header { display: flex; align-items: center; gap: 0.5rem; }
    .icon { font-size: 1.1rem; font-weight: bold; }
    .step-name { font-weight: 500; flex: 1; }
    .duration { font-size: 0.75rem; color: #94a3b8; }
    .step-detail { margin-top: 0.5rem; font-size: 0.85rem; color: #94a3b8; word-break: break-all; }
    .screenshot { margin-top: 0.75rem; text-align: center; }
    .screenshot a { display: inline-block; cursor: zoom-in; }
    .screenshot img { max-width: 300px; border-radius: 8px; border: 1px solid #334155; transition: transform 0.2s; }
    .screenshot img:hover { transform: scale(1.05); }
    .recording { margin-top: 2rem; }
    .recording h3 { margin-bottom: 0.5rem; }
    .recording video { border-radius: 8px; border: 1px solid #334155; }
    .recording a { color: #60a5fa; font-size: 0.85rem; }
    .timestamp { font-size: 0.75rem; color: #64748b; margin-top: 2rem; }
  </style>
</head>
<body>
  <div class="container">
    <h1>${result.name}</h1>
    <div class="summary">
      <div class="summary-item">
        <div class="value"><span class="badge ${allPassed ? "pass" : "fail"}">${allPassed ? "PASSED" : "FAILED"}</span></div>
      </div>
      <div class="summary-item">
        <div class="value" style="color:#22c55e">${passed}</div>
        <div class="label">Passed</div>
      </div>
      <div class="summary-item">
        <div class="value" style="color:${failed > 0 ? "#ef4444" : "#94a3b8"}">${failed}</div>
        <div class="label">Failed</div>
      </div>
      <div class="summary-item">
        <div class="value">${total}</div>
        <div class="label">Total</div>
      </div>
      <div class="summary-item">
        <div class="value">${formatDuration(duration)}</div>
        <div class="label">Duration</div>
      </div>
    </div>
    ${stepsHtml}
    ${recordingHtml}
    <p class="timestamp">Report generated at ${new Date().toLocaleString()}</p>
  </div>
</body>
</html>`;
}

/** Remove previous test artifacts (screenshots, recordings, report) from e2e/. */
export function cleanArtifacts(): void {
  const dir = resolve("e2e");
  for (const file of readdirSync(dir)) {
    if (file.endsWith(".png") || file.endsWith(".mp4") || file === "report.html") {
      unlinkSync(join(dir, file));
    }
  }
}

export function writeAndOpenReport(result: TestResult): void {
  const html = generateReport(result);
  const reportPath = resolve("e2e/report.html");
  writeFileSync(reportPath, html);
  console.log(`\nReport: ${reportPath}`);
  execSync(`open "${reportPath}"`);
}
