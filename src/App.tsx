import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BarChart3, Shield, Settings as SettingsIcon } from "lucide-react";
import {
  AccelSample,
  AppTab,
  CrashIncident,
  CrashTelemetry,
  DetectionStage,
  DetectionThresholds,
  HospitalRoutingResult,
  OfflineQueuedAlert,
  RiderSettings,
  SeverityAssessment,
} from "./types";
import {
  CrashDetectionEngine,
  DEFAULT_THRESHOLDS,
  requestMotionPermission,
} from "./engine/crashDetector";
import { selectBestTraumaHospital } from "./engine/hospitalRouter";
import { assessCrashSeverity } from "./engine/severityService";
import { DEFAULT_MUMBAI_LOCATION, SAMPLE_HOSPITALS } from "./data/hospitals";
import { generateSeedIncidents, MUMBAI_BLACK_SPOTS } from "./data/mockIncidents";
import {
  clearDemoStorage,
  isOnboardingDone,
  loadOfflineQueue,
  loadSettings,
  loadStoredIncidents,
  markOnboardingDone,
  saveIncidents,
  saveOfflineQueue,
  saveSettings,
} from "./utils/storage";
import { OnboardingModal } from "./components/OnboardingModal";
import { OfflineQueueSummary, RideView } from "./components/RideView";
import { ConfirmScreen } from "./components/ConfirmScreen";
import { AlertFlowScreen } from "./components/AlertFlowScreen";
import { DashboardView } from "./components/DashboardView";
import { SettingsView } from "./components/SettingsView";
import { Phase2Modal } from "./components/Phase2Modal";

function getTimeOfDay(): "Day" | "Night" {
  const hour = new Date().getHours();
  return hour >= 19 || hour < 6 ? "Night" : "Day";
}

function buildSmsText(riderName: string, lat: number, lng: number, isoTime: string): string {
  const formattedTime = new Date(isoTime).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
  return `RiderSOS: ${riderName} may have crashed (two-wheeler). Location: https://maps.google.com/?q=${lat.toFixed(5)},${lng.toFixed(5)} Time: ${formattedTime}`;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>("ride");
  const [showOnboarding, setShowOnboarding] = useState<boolean>(() => !isOnboardingDone());
  const [showPhase2, setShowPhase2] = useState(false);

  const [settings, setSettings] = useState<RiderSettings>(() => loadSettings());
  const [incidents, setIncidents] = useState<CrashIncident[]>(
    () => loadStoredIncidents() ?? generateSeedIncidents()
  );
  const [offlineQueue, setOfflineQueue] = useState<OfflineQueuedAlert[]>(() => loadOfflineQueue());
  const [offlineMode, setOfflineMode] = useState(false);

  // Ride & crash detection state
  const [isRiding, setIsRiding] = useState(false);
  const [stage, setStage] = useState<DetectionStage>("idle");
  const [stageProgress, setStageProgress] = useState(0);
  const [samples, setSamples] = useState<AccelSample[]>([]);
  const [latestG, setLatestG] = useState(1.0);
  const [latestRot, setLatestRot] = useState(0);
  const [simulatingSequence, setSimulatingSequence] = useState(false);
  const [sensorNotice, setSensorNotice] = useState<string | null>(null);

  // GPS state
  const [lat, setLat] = useState(DEFAULT_MUMBAI_LOCATION.lat);
  const [lng, setLng] = useState(DEFAULT_MUMBAI_LOCATION.lng);
  const [accuracyMeters, setAccuracyMeters] = useState(18);
  const [speedKmh, setSpeedKmh] = useState(0);
  const [gpsMode, setGpsMode] = useState<"live" | "fallback" | "idle">("idle");
  const [locationLabel, setLocationLabel] = useState(DEFAULT_MUMBAI_LOCATION.label);
  const geoWatchRef = useRef<number | null>(null);
  const speedDriftTimerRef = useRef<number | null>(null);

  // Hidden Tuning panel (tap RiderSOS title 5 times)
  const [tuningOpen, setTuningOpen] = useState(false);
  const [thresholds, setThresholds] = useState<DetectionThresholds>({ ...DEFAULT_THRESHOLDS });
  const titleTapRef = useRef<{ count: number; lastTap: number }>({ count: 0, lastTap: 0 });

  // Active crash flow overlays
  const [confirmTelemetry, setConfirmTelemetry] = useState<CrashTelemetry | null>(null);
  const [activeAlert, setActiveAlert] = useState<{
    telemetry: CrashTelemetry;
    routing: HospitalRoutingResult;
    incidentId: string;
    smsMessage: string;
    smsHref: string;
    queuedOffline: boolean;
  } | null>(null);
  const [assessment, setAssessment] = useState<SeverityAssessment | null>(null);
  const [assessingSeverity, setAssessingSeverity] = useState(false);

  const engineRef = useRef<CrashDetectionEngine | null>(null);

  // Refs for latest values inside callbacks
  const coordsRef = useRef({ lat, lng, accuracyMeters, speedKmh, locationLabel });
  useEffect(() => {
    coordsRef.current = { lat, lng, accuracyMeters, speedKmh, locationLabel };
  }, [lat, lng, accuracyMeters, speedKmh, locationLabel]);

  // Persist changes to localStorage
  useEffect(() => {
    saveIncidents(incidents);
  }, [incidents]);

  useEffect(() => {
    saveOfflineQueue(offlineQueue);
  }, [offlineQueue]);

  // Auto-flush offline queue when browser reconnects or offlineMode turns off
  const flushOfflineQueue = useCallback(() => {
    setOfflineQueue((prev) => {
      const hasQueued = prev.some((item) => item.status === "queued");
      if (!hasQueued) return prev;
      const queuedIncidentIds = new Set(
        prev.filter((item) => item.status === "queued").map((item) => item.incidentId)
      );
      setIncidents((curr) =>
        curr.map((inc) =>
          queuedIncidentIds.has(inc.id) && inc.status === "Queued (Offline)"
            ? { ...inc, status: "Alert Sent" }
            : inc
        )
      );
      setActiveAlert((curr) =>
        curr && queuedIncidentIds.has(curr.incidentId) ? { ...curr, queuedOffline: false } : curr
      );
      return prev.map((item) =>
        item.status === "queued" ? { ...item, status: "sent" } : item
      );
    });
  }, []);

  useEffect(() => {
    const handleOnline = () => {
      if (!offlineMode) {
        flushOfflineQueue();
      }
    };
    window.addEventListener("online", handleOnline);
    return () => window.removeEventListener("online", handleOnline);
  }, [offlineMode, flushOfflineQueue]);

  useEffect(() => {
    if (!offlineMode && (typeof navigator === "undefined" || navigator.onLine)) {
      flushOfflineQueue();
    }
  }, [offlineMode, flushOfflineQueue]);

  const buildTelemetrySnapshot = useCallback(
    (peakGForce: number, peakRotationDegPerSec: number, simulated: boolean): CrashTelemetry => {
      const snap = coordsRef.current;
      const capturedSpeed =
        snap.speedKmh > 6 ? snap.speedKmh : simulated ? 46 : Math.max(snap.speedKmh, 28);
      return {
        lat: snap.lat,
        lng: snap.lng,
        accuracyMeters: snap.accuracyMeters,
        speedBeforeImpactKmh: capturedSpeed,
        peakGForce,
        peakRotationDegPerSec,
        timestamp: new Date().toISOString(),
        locationLabel: snap.locationLabel,
        locationType: DEFAULT_MUMBAI_LOCATION.locationType,
        timeOfDay: getTimeOfDay(),
        simulated,
      };
    },
    []
  );

  // Initialize crash detection engine once
  useEffect(() => {
    const engine = new CrashDetectionEngine(thresholds, {
      onSample: (sample) => {
        setLatestG(sample.g);
        setLatestRot(sample.rot);
        setSamples((prev) => {
          const next = [...prev, sample];
          return next.length > 64 ? next.slice(next.length - 64) : next;
        });
      },
      onStageChange: (nextStage, progress) => {
        setStage(nextStage);
        setStageProgress(progress);
      },
      onCrashDetected: (event) => {
        setSimulatingSequence(false);
        setConfirmTelemetry(
          buildTelemetrySnapshot(event.peakGForce, event.peakRotationDegPerSec, true)
        );
      },
      onSensorUnavailable: (reason) => {
        setSensorNotice(reason);
      },
    });
    engineRef.current = engine;

    return () => {
      engine.stop();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buildTelemetrySnapshot]);

  // Keep engine thresholds synced with Tuning sliders
  useEffect(() => {
    engineRef.current?.updateThresholds(thresholds);
  }, [thresholds]);

  const stopGpsWatch = useCallback(() => {
    if (geoWatchRef.current !== null && typeof navigator !== "undefined" && navigator.geolocation) {
      navigator.geolocation.clearWatch(geoWatchRef.current);
      geoWatchRef.current = null;
    }
    if (speedDriftTimerRef.current !== null) {
      window.clearInterval(speedDriftTimerRef.current);
      speedDriftTimerRef.current = null;
    }
  }, []);

  const startGpsWatch = useCallback(() => {
    stopGpsWatch();
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGpsMode("fallback");
      setSpeedKmh(38);
      setLocationLabel(DEFAULT_MUMBAI_LOCATION.label);
      return;
    }

    let gotRealFix = false;
    // Smooth demo cruising speed fallback if GPS doesn't resolve promptly
    speedDriftTimerRef.current = window.setInterval(() => {
      if (!gotRealFix) {
        setGpsMode("fallback");
        setSpeedKmh((prev) => {
          const base = prev > 10 ? prev : 38;
          const jitter = (Math.random() - 0.5) * 4;
          return Math.min(54, Math.max(28, base + jitter));
        });
      }
    }, 1500);

    try {
      geoWatchRef.current = navigator.geolocation.watchPosition(
        (pos) => {
          gotRealFix = true;
          setGpsMode("live");
          setLat(pos.coords.latitude);
          setLng(pos.coords.longitude);
          setAccuracyMeters(pos.coords.accuracy || 12);
          const rawSpeedMs = pos.coords.speed;
          setSpeedKmh(rawSpeedMs && rawSpeedMs >= 0 ? rawSpeedMs * 3.6 : 0);
          setLocationLabel(
            `GPS ${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`
          );
        },
        () => {
          gotRealFix = false;
          setGpsMode("fallback");
          setLat(DEFAULT_MUMBAI_LOCATION.lat);
          setLng(DEFAULT_MUMBAI_LOCATION.lng);
          setLocationLabel(DEFAULT_MUMBAI_LOCATION.label);
          setSpeedKmh((prev) => (prev > 10 ? prev : 38));
        },
        { enableHighAccuracy: true, maximumAge: 5000, timeout: 6000 }
      );
    } catch {
      setGpsMode("fallback");
      setSpeedKmh(38);
    }
  }, [stopGpsWatch]);

  useEffect(() => {
    return () => stopGpsWatch();
  }, [stopGpsWatch]);

  const handleToggleRide = async () => {
    if (isRiding) {
      setIsRiding(false);
      setSimulatingSequence(false);
      setSensorNotice(null);
      setSpeedKmh(0);
      setGpsMode("idle");
      stopGpsWatch();
      engineRef.current?.stop();
      return;
    }

    // Must run inside user tap handler for iOS DeviceMotion permission
    const perm = await requestMotionPermission();
    if (perm === "denied") {
      setSensorNotice(
        "Motion permission denied. Use the Simulate Crash button to test the alert flow."
      );
    } else if (perm === "unsupported") {
      setSensorNotice(
        "DeviceMotion API unavailable here. Baseline demo stream active — tap Simulate Crash anytime."
      );
    } else {
      setSensorNotice("Monitoring DeviceMotion sensors + GPS (baseline stream used if desktop).");
    }

    setSamples([]);
    setIsRiding(true);
    engineRef.current?.start();
    startGpsWatch();
  };

  const handleSimulateCrashInstant = () => {
    const snap = buildTelemetrySnapshot(6.2, 295, true);
    setConfirmTelemetry(snap);
  };

  const handleSimulateCrashSequence = () => {
    if (!isRiding) {
      setIsRiding(true);
      startGpsWatch();
    }
    setSamples([]);
    setSimulatingSequence(true);
    setSensorNotice("Running synthetic Impact → Fall → Stillness sequence through detector engine…");
    engineRef.current?.runSimulatedCrashSequence(() => {
      setSimulatingSequence(false);
    });
  };

  const handleCancelFalseAlarm = useCallback(() => {
    const t = confirmTelemetry;
    setConfirmTelemetry(null);
    setSimulatingSequence(false);
    engineRef.current?.resetToMonitoring();

    if (t) {
      const falseAlarmIncident: CrashIncident = {
        id: `INC-${Date.now()}`,
        timestamp: t.timestamp,
        riderName: settings.riderName,
        lat: t.lat,
        lng: t.lng,
        locationLabel: t.locationLabel,
        areaCluster: MUMBAI_BLACK_SPOTS[0].name,
        locationType: t.locationType,
        timeOfDay: t.timeOfDay,
        severity: "Low",
        status: "False Alarm",
        responseTimeMinutes: null,
        peakGForce: t.peakGForce,
        speedBeforeImpactKmh: t.speedBeforeImpactKmh,
        isLiveDemo: true,
      };
      setIncidents((prev) => [falseAlarmIncident, ...prev]);
    }
  }, [confirmTelemetry, settings.riderName]);

  const handleConfirmNeedHelp = useCallback(() => {
    const telemetry = confirmTelemetry;
    if (!telemetry) return;

    setConfirmTelemetry(null);
    setSimulatingSequence(false);
    engineRef.current?.resetToMonitoring();

    const routing = selectBestTraumaHospital(telemetry.lat, telemetry.lng, SAMPLE_HOSPITALS);
    const effectiveOffline =
      offlineMode || (typeof navigator !== "undefined" && !navigator.onLine);
    const smsMessage = buildSmsText(
      settings.riderName,
      telemetry.lat,
      telemetry.lng,
      telemetry.timestamp
    );
    const primaryPhones = settings.contacts
      .map((c) => c.phone.replace(/[^\d+]/g, ""))
      .filter(Boolean)
      .join(",");
    const smsHref = `sms:${primaryPhones}?body=${encodeURIComponent(smsMessage)}`;
    const incidentId = `INC-${Date.now()}`;

    const initialIncident: CrashIncident = {
      id: incidentId,
      timestamp: telemetry.timestamp,
      riderName: settings.riderName,
      lat: telemetry.lat,
      lng: telemetry.lng,
      locationLabel: telemetry.locationLabel,
      areaCluster: MUMBAI_BLACK_SPOTS[0].name,
      locationType: telemetry.locationType,
      timeOfDay: telemetry.timeOfDay,
      severity: telemetry.peakGForce >= 5.5 ? "High" : "Medium",
      status: effectiveOffline ? "Queued (Offline)" : "Alert Sent",
      responseTimeMinutes: routing.recommended.etaMinutes,
      peakGForce: telemetry.peakGForce,
      speedBeforeImpactKmh: telemetry.speedBeforeImpactKmh,
      recommendedHospitalName: routing.recommended.hospital.name,
      isLiveDemo: true,
    };

    setIncidents((prev) => [initialIncident, ...prev]);

    if (effectiveOffline) {
      const queuedItem: OfflineQueuedAlert = {
        id: `Q-${Date.now()}`,
        createdAt: telemetry.timestamp,
        smsMessage,
        smsHref,
        incidentId,
        riderName: settings.riderName,
        lat: telemetry.lat,
        lng: telemetry.lng,
        hospitalName: routing.recommended.hospital.name,
        severity: initialIncident.severity,
        status: "queued",
      };
      setOfflineQueue((prev) => [queuedItem, ...prev]);
    }

    setActiveAlert({
      telemetry,
      routing,
      incidentId,
      smsMessage,
      smsHref,
      queuedOffline: effectiveOffline,
    });

    // Run Gemini severity assessment (falls back cleanly to rule-based estimate)
    setAssessment(null);
    setAssessingSeverity(true);
    assessCrashSeverity(telemetry, effectiveOffline).then((result) => {
      setAssessment(result);
      setAssessingSeverity(false);
      setIncidents((curr) =>
        curr.map((inc) =>
          inc.id === incidentId ? { ...inc, severity: result.severity } : inc
        )
      );
    });
  }, [confirmTelemetry, offlineMode, settings]);

  const handleTitleTap = () => {
    const now = Date.now();
    if (now - titleTapRef.current.lastTap > 2200) {
      titleTapRef.current.count = 1;
    } else {
      titleTapRef.current.count += 1;
    }
    titleTapRef.current.lastTap = now;

    if (titleTapRef.current.count >= 5) {
      titleTapRef.current.count = 0;
      setActiveTab("ride");
      setTuningOpen((prev) => !prev);
    }
  };

  const handleSaveSettings = (next: RiderSettings) => {
    setSettings(next);
    saveSettings(next);
  };

  const handleResetDemoData = () => {
    clearDemoStorage();
    const freshSeed = generateSeedIncidents();
    setIncidents(freshSeed);
    setOfflineQueue([]);
    setOfflineMode(false);
    setThresholds({ ...DEFAULT_THRESHOLDS });
    setSettings(loadSettings());
    setSensorNotice("Demo data reset to 60 seeded Mumbai incidents.");
  };

  const pendingQueueCount = useMemo(
    () => offlineQueue.filter((q) => q.status === "queued").length,
    [offlineQueue]
  );

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-slate-900 flex flex-col">
      {/* Compact Sticky Top Header (mobile-first ergonomic cap) */}
      <header className="sticky top-0 z-30 h-14 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4">
        <div className="max-w-6xl mx-auto h-full flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={handleTitleTap}
            className="text-xl font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer select-none"
            title="Tap 5 times for threshold tuning"
          >
            Rider<span className="text-red-600">SOS</span>
          </button>

          <span className="px-2 py-0.5 rounded-md bg-red-50 border border-red-200 text-[11px] font-bold tracking-wide text-red-700 whitespace-nowrap shrink-0">
            DEMO MODE
          </span>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 pt-4 pb-24">
        <OfflineQueueSummary
          queue={offlineQueue}
          onClearSent={() => setOfflineQueue((prev) => prev.filter((q) => q.status !== "queued"))}
        />

        {activeTab === "ride" && (
          <RideView
            isRiding={isRiding}
            onToggleRide={handleToggleRide}
            stage={stage}
            stageProgress={stageProgress}
            samples={samples}
            latestG={latestG}
            latestRot={latestRot}
            speedKmh={speedKmh}
            gpsMode={gpsMode}
            locationLabel={locationLabel}
            sensorNotice={sensorNotice}
            offlineMode={offlineMode}
            onToggleOfflineMode={() => setOfflineMode((prev) => !prev)}
            onResetDemoData={handleResetDemoData}
            onSimulateCrashInstant={handleSimulateCrashInstant}
            onSimulateCrashSequence={handleSimulateCrashSequence}
            simulatingSequence={simulatingSequence}
            tuningOpen={tuningOpen}
            onCloseTuning={() => setTuningOpen(false)}
            thresholds={thresholds}
            onUpdateThresholds={setThresholds}
            queuedCount={pendingQueueCount}
            contactsCount={settings.contacts.length}
            onGoToSettings={() => setActiveTab("settings")}
          />
        )}

        {activeTab === "dashboard" && <DashboardView incidents={incidents} />}

        {activeTab === "settings" && (
          <SettingsView
            settings={settings}
            onSaveSettings={handleSaveSettings}
            onOpenPhase2={() => setShowPhase2(true)}
            onReplayOnboarding={() => setShowOnboarding(true)}
          />
        )}
      </main>

      {/* Fixed Bottom Navigation Bar (3 Tabs: Ride, Dashboard, Settings) */}
      <nav
        aria-label="Primary navigation"
        className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
      >
        <div className="max-w-lg mx-auto grid grid-cols-3 h-16">
          {(
            [
              { id: "ride", label: "Ride", icon: Shield },
              { id: "dashboard", label: "Dashboard", icon: BarChart3 },
              { id: "settings", label: "Settings", icon: SettingsIcon },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                  active ? "text-red-600" : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <Icon className="w-5 h-5" strokeWidth={active ? 2.5 : 2} />
                <span className="text-[11px] font-semibold tracking-tight">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Full-screen overlays */}
      {showOnboarding && (
        <OnboardingModal
          onSkip={() => {
            markOnboardingDone();
            setShowOnboarding(false);
          }}
          onGetStarted={() => {
            markOnboardingDone();
            setShowOnboarding(false);
            setActiveTab("settings");
          }}
        />
      )}

      {confirmTelemetry && (
        <ConfirmScreen
          telemetry={confirmTelemetry}
          onCancelFalseAlarm={handleCancelFalseAlarm}
          onConfirmNeedHelp={handleConfirmNeedHelp}
        />
      )}

      {activeAlert && (
        <AlertFlowScreen
          telemetry={activeAlert.telemetry}
          settings={settings}
          routing={activeAlert.routing}
          assessment={assessment}
          assessingSeverity={assessingSeverity}
          offlineMode={offlineMode}
          smsMessage={activeAlert.smsMessage}
          smsHref={activeAlert.smsHref}
          queuedOffline={activeAlert.queuedOffline}
          onSimulateReconnect={() => {
            setOfflineMode(false);
            flushOfflineQueue();
          }}
          onBackToRide={() => {
            setActiveAlert(null);
            setActiveTab("ride");
          }}
          onCloseToDashboard={() => {
            setActiveAlert(null);
            setActiveTab("dashboard");
          }}
        />
      )}

      {showPhase2 && <Phase2Modal onClose={() => setShowPhase2(false)} />}
    </div>
  );
}
