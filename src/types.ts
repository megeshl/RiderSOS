export type AppTab = "ride" | "dashboard" | "settings";

export type TraumaLevel = "Level 1" | "Level 2" | "Level 3" | "none";

export type SeverityLevel = "Low" | "Medium" | "High";

export type IncidentStatus =
  | "Alert Sent"
  | "Queued (Offline)"
  | "False Alarm"
  | "Dispatched"
  | "Resolved";

export type DetectionStage = "idle" | "monitoring" | "impact" | "fall" | "stillness" | "triggered";

export interface EmergencyContact {
  id: string;
  name: string;
  phone: string;
}

export interface RiderSettings {
  riderName: string;
  contacts: EmergencyContact[];
}

export interface DetectionThresholds {
  /**
   * Peak acceleration magnitude in g required to register Stage 1 (Impact).
   * Normal riding bumps and potholes stay below ~2.2-2.8g; a real crash
   * produces a sharp spike above ~3.5g.
   */
  impactGThreshold: number;
  /**
   * Rotational velocity in deg/s required to register Stage 2 (Fall/tumble).
   * Distinguishes a vertical pothole hit from a bike tipping/sliding over.
   */
  rotationDegPerSecThreshold: number;
  /**
   * Maximum window (ms) after Impact in which the Fall spike must occur.
   * Ensures Impact and Fall belong to the same physical crash event.
   */
  fallWindowMs: number;
  /**
   * Maximum acceleration variance (g^2) allowed during Stage 3 (Stillness).
   * Confirms the rider/phone came to rest rather than continuing to ride.
   */
  stillnessVarianceThreshold: number;
  /**
   * Duration (ms) of sustained low-variance stillness required before
   * triggering the confirmation countdown.
   */
  stillnessDurationMs: number;
}

export interface CrashTelemetry {
  lat: number;
  lng: number;
  accuracyMeters: number;
  speedBeforeImpactKmh: number;
  peakGForce: number;
  peakRotationDegPerSec: number;
  timestamp: string;
  locationLabel: string;
  locationType: "Urban arterial" | "Highway flyover" | "Suburban junction" | "Rural stretch";
  timeOfDay: "Day" | "Night";
  simulated: boolean;
}

export interface Hospital {
  id: string;
  name: string;
  area: string;
  lat: number;
  lng: number;
  traumaLevel: TraumaLevel;
  hasEmergency: boolean;
  phone: string;
}

export interface RankedHospital {
  hospital: Hospital;
  distanceKm: number;
  etaMinutes: number;
  effectiveScoreKm: number;
}

export interface HospitalRoutingResult {
  recommended: RankedHospital;
  nearestOverall: RankedHospital;
  alternatives: RankedHospital[];
  skippedNearestNonTrauma: boolean;
  explanation: string;
}

export interface SeverityAssessment {
  severity: SeverityLevel;
  reason: string;
  firstAidTips: string[];
  source: "gemini" | "fallback";
  fallbackNote?: string;
}

export interface CrashIncident {
  id: string;
  timestamp: string;
  riderName: string;
  lat: number;
  lng: number;
  locationLabel: string;
  areaCluster: string;
  locationType: "Urban arterial" | "Highway flyover" | "Suburban junction" | "Rural stretch";
  timeOfDay: "Day" | "Night";
  severity: SeverityLevel;
  status: IncidentStatus;
  responseTimeMinutes: number | null;
  peakGForce: number;
  speedBeforeImpactKmh: number;
  recommendedHospitalName?: string;
  isLiveDemo?: boolean;
}

export interface OfflineQueuedAlert {
  id: string;
  createdAt: string;
  smsMessage: string;
  smsHref: string;
  incidentId: string;
  riderName: string;
  lat: number;
  lng: number;
  hospitalName: string;
  severity: SeverityLevel;
  status: "queued" | "sent";
}

export interface AccelSample {
  t: number;
  g: number;
  rot: number;
  stage: DetectionStage;
}
