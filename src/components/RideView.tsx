import {
  Activity,
  AlertOctagon,
  MapPin,
  Navigation,
  Play,
  RotateCcw,
  ShieldAlert,
  SlidersHorizontal,
  Square,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import {
  AccelSample,
  DetectionStage,
  DetectionThresholds,
  OfflineQueuedAlert,
} from "../types";
import { DEFAULT_THRESHOLDS } from "../engine/crashDetector";
import { LiveAccelChart } from "./LiveAccelChart";

interface RideViewProps {
  isRiding: boolean;
  onToggleRide: () => void;
  stage: DetectionStage;
  stageProgress: number;
  samples: AccelSample[];
  latestG: number;
  latestRot: number;
  speedKmh: number;
  gpsMode: "live" | "fallback" | "idle";
  locationLabel: string;
  sensorNotice: string | null;
  offlineMode: boolean;
  onToggleOfflineMode: () => void;
  onResetDemoData: () => void;
  onSimulateCrashInstant: () => void;
  onSimulateCrashSequence: () => void;
  simulatingSequence: boolean;
  tuningOpen: boolean;
  onCloseTuning: () => void;
  thresholds: DetectionThresholds;
  onUpdateThresholds: (next: DetectionThresholds) => void;
  queuedCount: number;
  contactsCount: number;
  onGoToSettings: () => void;
}

export function RideView({
  isRiding,
  onToggleRide,
  stage,
  stageProgress,
  samples,
  latestG,
  latestRot,
  speedKmh,
  gpsMode,
  locationLabel,
  sensorNotice,
  offlineMode,
  onToggleOfflineMode,
  onResetDemoData,
  onSimulateCrashInstant,
  onSimulateCrashSequence,
  simulatingSequence,
  tuningOpen,
  onCloseTuning,
  thresholds,
  onUpdateThresholds,
  queuedCount,
  contactsCount,
  onGoToSettings,
}: RideViewProps) {
  const browserOnline = typeof navigator === "undefined" ? true : navigator.onLine;
  const effectiveOffline = offlineMode || !browserOnline;

  const stageSteps: Array<{ key: DetectionStage; title: string; detail: string; done: boolean; active: boolean }> = [
    {
      key: "impact",
      title: "1. Impact",
      detail: `> ${thresholds.impactGThreshold.toFixed(1)} g spike`,
      done: stage === "fall" || stage === "stillness" || stage === "triggered",
      active: stage === "impact",
    },
    {
      key: "fall",
      title: "2. Fall",
      detail: `> ${Math.round(thresholds.rotationDegPerSecThreshold)}°/s within ${(thresholds.fallWindowMs / 1000).toFixed(1)}s`,
      done: stage === "stillness" || stage === "triggered",
      active: stage === "fall",
    },
    {
      key: "stillness",
      title: "3. Stillness",
      detail: `Low motion for ${(thresholds.stillnessDurationMs / 1000).toFixed(1)}s`,
      done: stage === "triggered",
      active: stage === "stillness",
    },
  ];

  return (
    <div className="space-y-4">
      {effectiveOffline && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 flex items-start gap-3">
          <WifiOff className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <div className="text-sm text-amber-900">
            <p className="font-semibold">Offline mode active — SMS fallback ready</p>
            <p className="text-amber-800/90 mt-0.5">
              Alerts will prefill an SMS with GPS coordinates and queue until connectivity returns
              {queuedCount > 0 ? ` (${queuedCount} queued).` : "."}
            </p>
          </div>
        </div>
      )}

      {/* Hidden Tuning Panel (opened by tapping RiderSOS title 5 times) */}
      {tuningOpen && (
        <section className="rounded-2xl bg-slate-900 text-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-red-400" />
              <h2 className="font-bold text-base">Detection Threshold Tuning</h2>
            </div>
            <button
              type="button"
              onClick={onCloseTuning}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 cursor-pointer"
              aria-label="Close tuning panel"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="text-xs text-slate-300">
            Hidden calibration panel (unlocked via 5 taps on the RiderSOS header title). Changes take effect immediately.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-slate-300">Impact threshold</span>
                <span className="font-mono text-white font-semibold">
                  {thresholds.impactGThreshold.toFixed(1)} g
                </span>
              </div>
              <input
                type="range"
                min={2.0}
                max={6.0}
                step={0.1}
                value={thresholds.impactGThreshold}
                onChange={(e) =>
                  onUpdateThresholds({ ...thresholds, impactGThreshold: Number(e.target.value) })
                }
                className="ridersos-slider"
              />
            </label>

            <label className="block space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-slate-300">Fall rotation spike</span>
                <span className="font-mono text-white font-semibold">
                  {Math.round(thresholds.rotationDegPerSecThreshold)} °/s
                </span>
              </div>
              <input
                type="range"
                min={80}
                max={350}
                step={10}
                value={thresholds.rotationDegPerSecThreshold}
                onChange={(e) =>
                  onUpdateThresholds({
                    ...thresholds,
                    rotationDegPerSecThreshold: Number(e.target.value),
                  })
                }
                className="ridersos-slider"
              />
            </label>

            <label className="block space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-slate-300">Fall window after impact</span>
                <span className="font-mono text-white font-semibold">
                  {(thresholds.fallWindowMs / 1000).toFixed(1)} s
                </span>
              </div>
              <input
                type="range"
                min={1000}
                max={4000}
                step={250}
                value={thresholds.fallWindowMs}
                onChange={(e) =>
                  onUpdateThresholds({ ...thresholds, fallWindowMs: Number(e.target.value) })
                }
                className="ridersos-slider"
              />
            </label>

            <label className="block space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-slate-300">Stillness duration</span>
                <span className="font-mono text-white font-semibold">
                  {(thresholds.stillnessDurationMs / 1000).toFixed(1)} s
                </span>
              </div>
              <input
                type="range"
                min={2000}
                max={8000}
                step={500}
                value={thresholds.stillnessDurationMs}
                onChange={(e) =>
                  onUpdateThresholds({ ...thresholds, stillnessDurationMs: Number(e.target.value) })
                }
                className="ridersos-slider"
              />
            </label>

            <label className="block space-y-1.5 sm:col-span-2">
              <div className="flex justify-between text-xs">
                <span className="text-slate-300">Stillness variance max</span>
                <span className="font-mono text-white font-semibold">
                  {thresholds.stillnessVarianceThreshold.toFixed(3)} g²
                </span>
              </div>
              <input
                type="range"
                min={0.01}
                max={0.15}
                step={0.005}
                value={thresholds.stillnessVarianceThreshold}
                onChange={(e) =>
                  onUpdateThresholds({
                    ...thresholds,
                    stillnessVarianceThreshold: Number(e.target.value),
                  })
                }
                className="ridersos-slider"
              />
            </label>
          </div>

          <button
            type="button"
            onClick={() => onUpdateThresholds({ ...DEFAULT_THRESHOLDS })}
            className="text-xs font-semibold text-red-300 hover:text-red-200 underline cursor-pointer"
          >
            Restore default thresholds
          </button>
        </section>
      )}

      {/* Responsive 2-column grid on desktop, crisp stacked thumb-friendly layout on mobile */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Primary Column: Start Ride Control + Simulate Crash */}
        <div className="lg:col-span-5 space-y-4">
          <section className="rounded-3xl bg-white border border-slate-200 p-5 sm:p-6 shadow-xs">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-slate-500">
                  {isRiding ? "Monitoring active" : "Standby · Sensors off"}
                </p>
                <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 text-balance">
                  {isRiding ? "Crash Guard Armed" : "Ready to Ride"}
                </h1>
              </div>
              <div className="text-right">
                <span className="font-mono text-3xl font-bold text-slate-900 tabular-nums leading-none">
                  {isRiding ? Math.round(speedKmh) : "0"}
                </span>
                <p className="text-[11px] font-medium text-slate-500 mt-1">km/h GPS</p>
              </div>
            </div>

            <div className="mt-3 flex items-center gap-1.5 text-xs text-slate-600">
              <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="truncate">{locationLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="shrink-0">
                {gpsMode === "live" ? "Live GPS" : gpsMode === "fallback" ? "Mumbai default" : "Idle"}
              </span>
            </div>

            <button
              type="button"
              onClick={onToggleRide}
              className={`mt-5 w-full min-h-[64px] rounded-2xl font-extrabold text-lg tracking-tight flex items-center justify-center gap-2.5 transition-all active:scale-[0.98] cursor-pointer ${
                isRiding
                  ? "bg-slate-900 text-white hover:bg-slate-800"
                  : "bg-emerald-600 text-white hover:bg-emerald-700 shadow-md shadow-emerald-600/20"
              }`}
            >
              {isRiding ? (
                <>
                  <Square className="w-5 h-5 fill-current" />
                  <span>Stop Ride</span>
                </>
              ) : (
                <>
                  <Play className="w-5 h-5 fill-current" />
                  <span>Start Ride</span>
                </>
              )}
            </button>

            <p className="mt-2.5 text-xs text-slate-500 text-center">
              Motion sensors run only while a ride is active to save battery.{" "}
              <button
                type="button"
                onClick={onGoToSettings}
                className="font-semibold text-slate-700 underline hover:text-slate-900 cursor-pointer"
              >
                {contactsCount} {contactsCount === 1 ? "contact" : "contacts"} ready
              </button>
              .
            </p>
          </section>

          {/* Always-visible main demo action: Red Simulate Crash button */}
          <section className="rounded-3xl bg-red-50/70 border border-red-200 p-5 space-y-3">
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              <div>
                <h2 className="font-bold text-sm text-slate-900">Live Demo Trigger</h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Browser motion sensors may be blocked in preview mode. Use this anytime to test the full crash alert flow.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onSimulateCrashInstant}
              className="w-full min-h-[60px] rounded-2xl bg-red-600 hover:bg-red-700 text-white font-extrabold text-lg tracking-tight flex items-center justify-center gap-2.5 shadow-lg shadow-red-600/25 active:scale-[0.98] transition-all cursor-pointer"
            >
              <AlertOctagon className="w-5 h-5" />
              <span>Simulate Crash</span>
            </button>

            <button
              type="button"
              onClick={onSimulateCrashSequence}
              disabled={simulatingSequence}
              className="w-full min-h-[44px] rounded-xl bg-white border border-red-200 text-red-700 font-semibold text-sm hover:bg-red-50 disabled:opacity-60 transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <Activity className="w-4 h-4" />
              <span>
                {simulatingSequence
                  ? "Running Impact → Fall → Stillness…"
                  : "Watch 3-Stage Sensor Sequence"}
              </span>
            </button>
          </section>
        </div>

        {/* Secondary Column: Live Acceleration Graph + Sequence Progress + Demo Controls */}
        <div className="lg:col-span-7 space-y-4">
          <section className="rounded-3xl bg-white border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-bold text-base text-slate-900">Acceleration Magnitude</h2>
                <p className="text-xs text-slate-500">
                  Sequence-based detection filters out potholes and phone drops
                </p>
              </div>
              <div className="text-right font-mono tabular-nums shrink-0">
                <div className="text-lg font-bold text-slate-900 leading-tight">
                  {latestG.toFixed(2)} g
                </div>
                <div className="text-[11px] text-slate-500">{Math.round(latestRot)} °/s</div>
              </div>
            </div>

            <LiveAccelChart
              samples={samples}
              impactThresholdG={thresholds.impactGThreshold}
              active={isRiding}
            />

            {/* 3-Stage Crash Detection Sequence readout */}
            <div className="pt-3 border-t border-slate-100">
              <div className="grid grid-cols-3 gap-2">
                {stageSteps.map((s) => (
                  <div
                    key={s.key}
                    className={`rounded-xl px-3 py-2.5 border transition-colors ${
                      s.done
                        ? "bg-red-600 border-red-600 text-white"
                        : s.active
                          ? "bg-red-50 border-red-300 text-red-900"
                          : "bg-slate-50 border-slate-200/80 text-slate-600"
                    }`}
                  >
                    <p className="text-xs font-bold leading-tight">{s.title}</p>
                    <p
                      className={`text-[11px] mt-0.5 leading-snug ${
                        s.done ? "text-red-100" : s.active ? "text-red-700" : "text-slate-500"
                      }`}
                    >
                      {s.detail}
                    </p>
                  </div>
                ))}
              </div>
              {stageProgress > 0 && stageProgress < 1 && (
                <div className="mt-2.5 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full bg-red-600 transition-transform duration-150 origin-left"
                    style={{ transform: `scaleX(${stageProgress})` }}
                  />
                </div>
              )}
              {sensorNotice && (
                <p className="mt-2.5 text-xs text-slate-500 flex items-center gap-1.5">
                  <Navigation className="w-3.5 h-3.5 shrink-0" />
                  <span>{sensorNotice}</span>
                </p>
              )}
            </div>
          </section>

          {/* Demo Controls Card */}
          <section className="rounded-3xl bg-white border border-slate-200 p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-bold text-sm text-slate-900">Demo controls</h2>
              <span className="text-xs text-slate-500">All alerts simulated for demo</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={onToggleOfflineMode}
                aria-pressed={offlineMode}
                className={`min-h-[52px] rounded-2xl border px-4 py-2.5 flex items-center justify-between transition-colors cursor-pointer ${
                  offlineMode
                    ? "bg-amber-50 border-amber-300 text-amber-900"
                    : "bg-slate-50 border-slate-200 text-slate-800 hover:bg-slate-100"
                }`}
              >
                <span className="flex items-center gap-2 text-sm font-semibold">
                  {offlineMode ? (
                    <WifiOff className="w-4 h-4 text-amber-700" />
                  ) : (
                    <Wifi className="w-4 h-4 text-slate-500" />
                  )}
                  <span>Offline mode</span>
                </span>
                <span
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    offlineMode ? "bg-amber-600" : "bg-slate-300"
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                      offlineMode ? "translate-x-6" : "translate-x-1"
                    }`}
                  />
                </span>
              </button>

              <button
                type="button"
                onClick={onResetDemoData}
                className="min-h-[52px] rounded-2xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 px-4 py-2.5 flex items-center justify-center gap-2 text-sm font-semibold transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4 text-slate-600" />
                <span>Reset demo data</span>
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

export function OfflineQueueSummary({
  queue,
  onClearSent,
}: {
  queue: OfflineQueuedAlert[];
  onClearSent: () => void;
}) {
  const pending = queue.filter((q) => q.status === "queued");
  if (pending.length === 0) return null;
  return (
    <div className="mb-4 rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 flex items-center justify-between gap-3 text-sm">
      <div className="text-amber-900">
        <span className="font-bold">{pending.length} alert queued</span> — will auto-send when back online.
      </div>
      <button
        type="button"
        onClick={onClearSent}
        className="text-xs font-semibold text-amber-800 underline shrink-0 cursor-pointer"
      >
        Dismiss
      </button>
    </div>
  );
}
