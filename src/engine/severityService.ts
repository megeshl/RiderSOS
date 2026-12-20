import { CrashTelemetry, SeverityAssessment, SeverityLevel } from "../types";

/**
 * Deterministic rule-based fallback used when offline or when the Gemini API
 * endpoint cannot be reached.
 */
export function computeRuleBasedSeverity(
  telemetry: CrashTelemetry,
  fallbackNote?: string
): SeverityAssessment {
  const { peakGForce, speedBeforeImpactKmh, peakRotationDegPerSec, timeOfDay } = telemetry;

  let score = 0;
  if (peakGForce >= 6.0) score += 3;
  else if (peakGForce >= 4.2) score += 2;
  else score += 1;

  if (speedBeforeImpactKmh >= 55) score += 3;
  else if (speedBeforeImpactKmh >= 32) score += 2;
  else score += 1;

  if (peakRotationDegPerSec >= 260) score += 1;
  if (timeOfDay === "Night") score += 1;

  let severity: SeverityLevel = "Low";
  let reason = `Moderate bump detected (${peakGForce.toFixed(1)}g at ${Math.round(speedBeforeImpactKmh)} km/h); check rider responsiveness.`;

  if (score >= 6) {
    severity = "High";
    reason = `High-energy ${peakGForce.toFixed(1)}g impact at ~${Math.round(speedBeforeImpactKmh)} km/h${timeOfDay === "Night" ? " during low-visibility night hours" : ""}.`;
  } else if (score >= 4) {
    severity = "Medium";
    reason = `Significant ${peakGForce.toFixed(1)}g impact with fall rotation (${Math.round(peakRotationDegPerSec)} deg/s) at ${Math.round(speedBeforeImpactKmh)} km/h.`;
  }

  return {
    severity,
    reason,
    firstAidTips: [
      "Keep the rider still and do not remove the helmet unless breathing is blocked.",
      "Move oncoming traffic away and turn on hazard lights to secure the lane.",
      "Control any visible bleeding with clean firm cloth pressure until 108 arrives.",
    ],
    source: "fallback",
    fallbackNote,
  };
}

/**
 * Calls server-side Gemini endpoint (/api/assess-severity) for AI triage,
 * automatically falling back to the rule-based estimate when offline or on error.
 */
export async function assessCrashSeverity(
  telemetry: CrashTelemetry,
  offlineMode: boolean
): Promise<SeverityAssessment> {
  if (offlineMode || (typeof navigator !== "undefined" && !navigator.onLine)) {
    return computeRuleBasedSeverity(
      telemetry,
      "Offline mode active — using local rule-based estimate."
    );
  }

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 9000);

  try {
    const res = await fetch("/api/assess-severity", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        peakGForce: telemetry.peakGForce,
        rotationDegPerSec: telemetry.peakRotationDegPerSec,
        speedBeforeImpactKmh: telemetry.speedBeforeImpactKmh,
        timeOfDay: telemetry.timeOfDay,
        locationType: telemetry.locationType,
      }),
    });

    if (!res.ok) {
      let errMsg = `AI service unavailable (${res.status})`;
      try {
        const errJson = (await res.json()) as { error?: string };
        if (errJson?.error) errMsg = errJson.error;
      } catch {
        // Keep generic message
      }
      return computeRuleBasedSeverity(telemetry, errMsg);
    }

    const data = (await res.json()) as SeverityAssessment;
    if (
      (data.severity === "Low" || data.severity === "Medium" || data.severity === "High") &&
      typeof data.reason === "string" &&
      Array.isArray(data.firstAidTips) &&
      data.firstAidTips.length === 3
    ) {
      return {
        ...data,
        source: "gemini",
      };
    }

    return computeRuleBasedSeverity(telemetry, "AI response format invalid — using rule-based estimate.");
  } catch (err) {
    const note =
      err instanceof DOMException && err.name === "AbortError"
        ? "AI request timed out — using rule-based estimate."
        : "Unable to reach AI triage service — using rule-based estimate.";
    return computeRuleBasedSeverity(telemetry, note);
  } finally {
    window.clearTimeout(timeout);
  }
}
