import { AccelSample, DetectionStage, DetectionThresholds } from "../types";

/**
 * Single source of truth for all crash detection thresholds.
 * Exposed via the hidden Tuning panel (tap header title 5 times on Ride screen).
 */
export const DEFAULT_THRESHOLDS: DetectionThresholds = {
  /**
   * Stage 1 — IMPACT (~3.5 g):
   * Normal commuting hits (speed breakers, sharp potholes, hard braking) peak
   * around 1.8g–2.7g on a handlebar/pocket-mounted phone. Setting impact above
   * ~3.5g catches hard collisions while rejecting routine road bumps.
   */
  impactGThreshold: 3.5,

  /**
   * Stage 2 — FALL (~180 deg/s rotation rate spike):
   * A deep pothole creates a vertical g-spike but almost no sustained tipping
   * rotation. When a two-wheeler goes down or slides, the phone experiences
   * sharp angular velocity from pitching, rolling, or tumbling.
   */
  rotationDegPerSecThreshold: 180,

  /**
   * Fall correlation window (~2000 ms):
   * The fall/tumble must occur within ~2 seconds of the initial impact spike so
   * unrelated motions (e.g., pulling the phone out minutes later) don't chain
   * into a false positive.
   */
  fallWindowMs: 2000,

  /**
   * Stage 3 — STILLNESS variance threshold (~0.04 g^2):
   * After a serious fall where the rider cannot cancel or pick up the phone,
   * the accelerometer settles near 1g gravity with very low sample variance.
   * If the rider picks up the phone or keeps rolling, variance stays higher.
   */
  stillnessVarianceThreshold: 0.04,

  /**
   * Stillness confirmation duration (~4000 ms):
   * Waiting ~4 seconds of continuous stillness filters out minor phone drops
   * that are immediately picked back up while keeping response time fast enough
   * to save precious golden-hour seconds.
   */
  stillnessDurationMs: 4000,
};

export interface CrashDetectionEvent {
  peakGForce: number;
  peakRotationDegPerSec: number;
  triggeredAt: number;
}

export interface CrashDetectorCallbacks {
  onSample: (sample: AccelSample) => void;
  onStageChange: (stage: DetectionStage, progress: number) => void;
  onCrashDetected: (event: CrashDetectionEvent) => void;
  onSensorUnavailable?: (reason: string) => void;
}

interface DeviceMotionEventiOS extends DeviceMotionEvent {
  requestPermission?: () => Promise<"granted" | "denied">;
}

/**
 * Prompts iOS Safari 13+ users for motion sensor permission inside a user tap handler.
 */
export async function requestMotionPermission(): Promise<"granted" | "denied" | "unsupported"> {
  if (typeof window === "undefined" || typeof DeviceMotionEvent === "undefined") {
    return "unsupported";
  }

  const dme = DeviceMotionEvent as unknown as DeviceMotionEventiOS;
  if (typeof dme.requestPermission === "function") {
    try {
      const result = await dme.requestPermission();
      return result === "granted" ? "granted" : "denied";
    } catch {
      return "denied";
    }
  }

  return "granted";
}

function computeVariance(values: number[]): number {
  if (values.length < 2) return 1;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const sqDiffs = values.reduce((sum, v) => sum + (v - mean) ** 2, 0);
  return sqDiffs / values.length;
}

/**
 * Stateful 3-stage crash detection engine:
 *   monitoring -> impact -> fall -> stillness -> triggered
 *
 * A single acceleration spike NEVER triggers an alert. All three stages must
 * occur in sequence within the configured timing windows.
 */
export class CrashDetectionEngine {
  private thresholds: DetectionThresholds;
  private callbacks: CrashDetectorCallbacks;
  private active = false;
  private usingRealSensor = false;
  private lastRealEventTime = 0;

  private stage: DetectionStage = "idle";
  private impactTime = 0;
  private fallTime = 0;
  private peakG = 0;
  private peakRot = 0;
  private stillnessWindow: Array<{ t: number; g: number }> = [];
  private stillnessStartTime = 0;

  private simTimer: number | null = null;
  private demoSequenceTimer: number | null = null;
  private runningDemoSequence = false;
  private motionListener: ((ev: DeviceMotionEvent) => void) | null = null;

  constructor(thresholds: DetectionThresholds, callbacks: CrashDetectorCallbacks) {
    this.thresholds = { ...thresholds };
    this.callbacks = callbacks;
  }

  public updateThresholds(next: DetectionThresholds): void {
    this.thresholds = { ...next };
  }

  public isRunning(): boolean {
    return this.active;
  }

  public start(): void {
    if (this.active) return;
    this.active = true;
    this.resetSequence("monitoring");

    this.motionListener = (event: DeviceMotionEvent) => {
      const acc = event.accelerationIncludingGravity;
      if (!acc || (acc.x === null && acc.y === null && acc.z === null)) {
        return;
      }
      this.usingRealSensor = true;
      this.lastRealEventTime = Date.now();

      const x = acc.x ?? 0;
      const y = acc.y ?? 0;
      const z = acc.z ?? 0;
      // Convert m/s^2 to g-units (9.80665 m/s^2 = 1g)
      const g = Math.sqrt(x * x + y * y + z * z) / 9.80665;

      const r = event.rotationRate;
      const rot = r
        ? Math.sqrt((r.alpha ?? 0) ** 2 + (r.beta ?? 0) ** 2 + (r.gamma ?? 0) ** 2)
        : 0;

      if (!this.runningDemoSequence) {
        this.processSample(g, rot, Date.now());
      }
    };

    if (typeof window !== "undefined" && "DeviceMotionEvent" in window) {
      window.addEventListener("devicemotion", this.motionListener);
    } else {
      this.callbacks.onSensorUnavailable?.(
        "DeviceMotion API unavailable in this browser. Live baseline stream active."
      );
    }

    // Gentle 10 Hz heartbeat stream when real accelerometer events are blocked/silent
    // (common on desktop browsers and sandboxed preview iframes)
    let phase = 0;
    this.simTimer = window.setInterval(() => {
      if (!this.active || this.runningDemoSequence) return;
      const now = Date.now();
      const realStreamFresh = this.usingRealSensor && now - this.lastRealEventTime < 1200;
      if (realStreamFresh) return;

      phase += 0.35;
      const roadNoise =
        1.0 + Math.sin(phase) * 0.08 + Math.cos(phase * 2.7) * 0.06 + (Math.random() - 0.5) * 0.14;
      const rotNoise = 6 + Math.abs(Math.sin(phase * 0.9)) * 12 + Math.random() * 8;
      this.processSample(Math.max(0.2, roadNoise), rotNoise, now);
    }, 100);
  }

  public stop(): void {
    this.active = false;
    this.cancelDemoSequence();
    if (this.motionListener && typeof window !== "undefined") {
      window.removeEventListener("devicemotion", this.motionListener);
      this.motionListener = null;
    }
    if (this.simTimer !== null) {
      window.clearInterval(this.simTimer);
      this.simTimer = null;
    }
    this.resetSequence("idle");
  }

  public resetToMonitoring(): void {
    this.cancelDemoSequence();
    if (this.active) {
      this.resetSequence("monitoring");
    } else {
      this.resetSequence("idle");
    }
  }

  private resetSequence(nextStage: DetectionStage): void {
    this.stage = nextStage;
    this.impactTime = 0;
    this.fallTime = 0;
    this.peakG = 0;
    this.peakRot = 0;
    this.stillnessWindow = [];
    this.stillnessStartTime = 0;
    this.callbacks.onStageChange(this.stage, 0);
  }

  /**
   * Feeds a realistic synthetic Impact -> Fall -> Stillness crash sequence
   * directly through the exact same threshold state machine used by live sensors.
   */
  public runSimulatedCrashSequence(onSequenceComplete?: () => void): void {
    this.cancelDemoSequence();
    if (!this.active) {
      this.active = true;
    }
    this.runningDemoSequence = true;
    this.resetSequence("monitoring");

    let step = 0;
    const totalSteps = 58; // ~5.8 seconds at 100ms tick (accelerated stillness visual)
    const impactG = Math.max(this.thresholds.impactGThreshold + 2.3, 5.8);
    const fallRot = Math.max(this.thresholds.rotationDegPerSecThreshold + 115, 295);

    this.demoSequenceTimer = window.setInterval(() => {
      const now = Date.now();
      step++;

      let g = 1.0 + (Math.random() - 0.5) * 0.1;
      let rot = 10 + Math.random() * 8;

      if (step <= 4) {
        // Normal riding right before impact
        g = 1.05 + (Math.random() - 0.5) * 0.2;
        rot = 14 + Math.random() * 12;
      } else if (step >= 5 && step <= 7) {
        // Stage 1: sharp collision impact spike (> 3.5g)
        g = step === 6 ? impactG : impactG * 0.72;
        rot = 70 + Math.random() * 40;
      } else if (step >= 8 && step <= 13) {
        // Stage 2: tumble / rotation spike within 2s after impact
        g = 1.9 + (Math.random() - 0.5) * 0.7;
        rot = step === 10 ? fallRot : fallRot * 0.78;
      } else {
        // Stage 3: rider/phone comes to near-perfect stillness on asphalt
        g = 0.99 + (Math.random() - 0.5) * 0.03;
        rot = 1.5 + Math.random() * 2;
      }

      this.processSample(g, rot, now, /* acceleratedStillness */ true);

      if (this.stage === "triggered" || step >= totalSteps) {
        this.cancelDemoSequence();
        onSequenceComplete?.();
      }
    }, 100);
  }

  private cancelDemoSequence(): void {
    this.runningDemoSequence = false;
    if (this.demoSequenceTimer !== null) {
      window.clearInterval(this.demoSequenceTimer);
      this.demoSequenceTimer = null;
    }
  }

  private processSample(g: number, rot: number, now: number, acceleratedStillness = false): void {
    const t = this.thresholds;
    const requiredStillMs = acceleratedStillness ? Math.min(t.stillnessDurationMs, 2400) : t.stillnessDurationMs;

    if (this.stage === "triggered" || this.stage === "idle") {
      this.callbacks.onSample({ t: now, g, rot, stage: this.stage });
      return;
    }

    if (this.stage === "monitoring") {
      if (g >= t.impactGThreshold) {
        this.stage = "impact";
        this.impactTime = now;
        this.peakG = g;
        this.peakRot = rot;
        this.callbacks.onStageChange("impact", 0.33);
      }
    } else if (this.stage === "impact") {
      this.peakG = Math.max(this.peakG, g);
      this.peakRot = Math.max(this.peakRot, rot);

      if (now - this.impactTime > t.fallWindowMs) {
        // No fall/rotation spike inside the window -> reject as pothole/bump
        this.resetSequence("monitoring");
      } else if (rot >= t.rotationDegPerSecThreshold) {
        this.stage = "fall";
        this.fallTime = now;
        this.stillnessWindow = [];
        this.stillnessStartTime = now;
        this.callbacks.onStageChange("fall", 0.66);
      }
    } else if (this.stage === "fall" || this.stage === "stillness") {
      this.peakG = Math.max(this.peakG, g);
      this.peakRot = Math.max(this.peakRot, rot);

      this.stillnessWindow.push({ t: now, g });
      // Keep sliding window of recent samples (~1.5s) to evaluate variance
      const cutoff = now - 1500;
      while (this.stillnessWindow.length > 0 && this.stillnessWindow[0].t < cutoff) {
        this.stillnessWindow.shift();
      }

      if (this.stillnessWindow.length >= 6) {
        const variance = computeVariance(this.stillnessWindow.map((s) => s.g));
        if (variance <= t.stillnessVarianceThreshold && rot < 35) {
          if (this.stage === "fall") {
            this.stage = "stillness";
            this.stillnessStartTime = now;
          }
          const elapsed = now - this.stillnessStartTime;
          const progress = Math.min(1, elapsed / requiredStillMs);
          this.callbacks.onStageChange("stillness", 0.66 + progress * 0.34);

          if (elapsed >= requiredStillMs) {
            this.stage = "triggered";
            this.callbacks.onStageChange("triggered", 1);
            this.callbacks.onCrashDetected({
              peakGForce: Number(this.peakG.toFixed(1)),
              peakRotationDegPerSec: Math.round(this.peakRot),
              triggeredAt: now,
            });
          }
        } else if (now - this.fallTime > requiredStillMs + 6000) {
          // Rider kept moving or picked up the phone -> reset sequence
          this.resetSequence("monitoring");
        } else {
          // Still tumbling/settling, reset stillness timer
          this.stillnessStartTime = now;
        }
      }
    }

    this.callbacks.onSample({ t: now, g, rot, stage: this.stage });
  }
}
