import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Hospital as HospitalIcon,
  Loader2,
  MessageSquare,
  Phone,
  ShieldAlert,
  Sparkles,
  WifiOff,
  ArrowLeft,
  Send,
} from "lucide-react";
import {
  CrashTelemetry,
  HospitalRoutingResult,
  RiderSettings,
  SeverityAssessment,
} from "../types";
import { LeafletMap } from "./LeafletMap";

interface AlertFlowScreenProps {
  telemetry: CrashTelemetry;
  settings: RiderSettings;
  routing: HospitalRoutingResult;
  assessment: SeverityAssessment | null;
  assessingSeverity: boolean;
  offlineMode: boolean;
  smsMessage: string;
  smsHref: string;
  queuedOffline: boolean;
  onSimulateReconnect?: () => void;
  onCloseToDashboard: () => void;
  onBackToRide: () => void;
}

export function AlertFlowScreen({
  telemetry,
  settings,
  routing,
  assessment,
  assessingSeverity,
  offlineMode,
  smsMessage,
  smsHref,
  queuedOffline,
  onSimulateReconnect,
  onCloseToDashboard,
  onBackToRide,
}: AlertFlowScreenProps) {
  // Progressive checklist ticks (1 -> 2 -> 3) with short demo-friendly delays
  const [step, setStep] = useState(0);

  useEffect(() => {
    const t1 = window.setTimeout(() => setStep(1), 650);
    const t2 = window.setTimeout(() => setStep(2), 1450);
    const t3 = window.setTimeout(() => setStep(3), 2250);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, []);

  const formattedTime = useMemo(
    () =>
      new Date(telemetry.timestamp).toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      }),
    [telemetry.timestamp]
  );

  const severityLabel = assessment?.severity ?? "Estimating…";
  const severityTone =
    assessment?.severity === "High"
      ? "bg-red-600 text-white"
      : assessment?.severity === "Medium"
        ? "bg-amber-500 text-white"
        : assessment?.severity === "Low"
          ? "bg-blue-600 text-white"
          : "bg-slate-200 text-slate-700";

  const emergencyPayload = {
    type: "TWO-WHEELER CRASH",
    rider: settings.riderName,
    lat: Number(telemetry.lat.toFixed(5)),
    lng: Number(telemetry.lng.toFixed(5)),
    accuracy_m: Math.round(telemetry.accuracyMeters),
    speed_before_impact_kmh: Math.round(telemetry.speedBeforeImpactKmh),
    time: formattedTime,
    severity_guess: assessment?.severity ?? "Pending AI triage",
    recommended_hospital: `${routing.recommended.hospital.name} (${routing.recommended.hospital.traumaLevel}, ${routing.recommended.distanceKm} km)`,
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#F6F7F9] overflow-y-auto">
      {/* Top sticky alert bar */}
      <header className="sticky top-0 z-30 bg-red-600 text-white px-4 py-3 shadow-sm">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <ShieldAlert className="w-5 h-5 shrink-0" />
            <div className="min-w-0">
              <h1 className="font-extrabold text-base leading-tight truncate">
                Emergency Alert Flow
              </h1>
              <p className="text-[11px] text-red-100 truncate">
                {queuedOffline
                  ? "Queued offline · SMS fallback ready · Simulated for demo"
                  : "Simulated for demo · No real calls or SMS sent"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onBackToRide}
            className="min-h-[40px] px-3 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Ride</span>
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-5 pb-12 space-y-4">
        {/* Offline mode SMS fallback banner */}
        {(offlineMode || queuedOffline) && (
          <section className="rounded-2xl bg-amber-50 border border-amber-300 p-4 space-y-3">
            <div className="flex items-start gap-2.5">
              <WifiOff className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h2 className="font-bold text-sm text-amber-950">
                  Offline mode: SMS fallback
                </h2>
                <p className="text-xs text-amber-900">
                  {queuedOffline
                    ? "Status: Queued, will retry when online. Network alert is saved locally and will automatically dispatch the moment connection returns."
                    : "Connection restored — queued alert sent automatically (simulated for demo)."}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <a
                href={smsHref}
                className="min-h-[44px] px-4 rounded-xl bg-amber-700 hover:bg-amber-800 text-white font-semibold text-sm inline-flex items-center gap-2 transition-colors"
              >
                <MessageSquare className="w-4 h-4" />
                <span>Open prefilled SMS app</span>
              </a>
              {queuedOffline && onSimulateReconnect && (
                <button
                  type="button"
                  onClick={onSimulateReconnect}
                  className="min-h-[44px] px-4 rounded-xl bg-white border border-amber-300 text-amber-900 font-semibold text-sm inline-flex items-center gap-2 hover:bg-amber-100/60 transition-colors cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  <span>Go back online &amp; retry</span>
                </button>
              )}
            </div>
          </section>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left column: Checklist + SMS + 108 payload */}
          <div className="lg:col-span-6 space-y-4">
            {/* Live Checklist */}
            <section className="rounded-3xl bg-white border border-slate-200 p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-bold text-base text-slate-900">Dispatch Progress</h2>
                <span className="text-xs font-medium text-slate-500">Simulated for demo</span>
              </div>

              <ol className="space-y-2.5">
                {[
                  {
                    idx: 1,
                    title: queuedOffline
                      ? "Contacts alert queued (SMS fallback ready)"
                      : `Contacts notified (${settings.contacts.length})`,
                    sub: settings.contacts.map((c) => c.name).join(", "),
                  },
                  {
                    idx: 2,
                    title: queuedOffline
                      ? "108 dispatch payload queued for retry"
                      : "108 ambulance service notified",
                    sub: "Flagged TWO-WHEELER CRASH with GPS & triage guess",
                  },
                  {
                    idx: 3,
                    title: "Trauma-capable hospital selected",
                    sub: `${routing.recommended.hospital.name} · ${routing.recommended.distanceKm} km (~${routing.recommended.etaMinutes} min ETA)`,
                  },
                ].map((item) => {
                  const done = step >= item.idx;
                  const active = step === item.idx - 1;
                  return (
                    <li
                      key={item.idx}
                      className={`rounded-2xl border p-3.5 flex items-start gap-3 transition-colors ${
                        done
                          ? "bg-emerald-50/70 border-emerald-200"
                          : active
                            ? "bg-slate-50 border-slate-300"
                            : "bg-slate-50/50 border-slate-100 opacity-65"
                      }`}
                    >
                      {done ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                      ) : active ? (
                        <Loader2 className="w-5 h-5 text-red-600 animate-spin shrink-0 mt-0.5" />
                      ) : (
                        <Clock className="w-5 h-5 text-slate-400 shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0">
                        <p className="font-semibold text-sm text-slate-900">{item.title}</p>
                        <p className="text-xs text-slate-600 mt-0.5">{item.sub}</p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </section>

            {/* Exact Contact SMS Message */}
            <section className="rounded-3xl bg-white border border-slate-200 p-5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-slate-600" />
                  <span>Emergency Contact Message</span>
                </h2>
                <span className="text-[11px] text-slate-500">Simulated for demo</span>
              </div>
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 text-sm text-slate-800 break-words leading-relaxed">
                {smsMessage}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span>
                  Recipients: {settings.contacts.map((c) => `${c.name} (${c.phone})`).join(" · ")}
                </span>
                <a
                  href={smsHref}
                  className="font-semibold text-red-700 hover:text-red-800 underline whitespace-nowrap"
                >
                  Launch SMS draft
                </a>
              </div>
            </section>

            {/* 108 Ambulance Payload Card */}
            <section className="rounded-3xl bg-slate-900 text-white p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-bold tracking-wide text-red-400">
                    TWO-WHEELER CRASH
                  </p>
                  <h2 className="font-bold text-base">108 Dispatch Payload</h2>
                </div>
                <span className="text-[11px] text-slate-400 shrink-0">Simulated for demo</span>
              </div>

              <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs pt-2 border-t border-white/10">
                <div>
                  <dt className="text-slate-400">Rider</dt>
                  <dd className="font-semibold text-white mt-0.5">{emergencyPayload.rider}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Severity guess</dt>
                  <dd className="font-semibold text-red-300 mt-0.5">{emergencyPayload.severity_guess}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Coordinates</dt>
                  <dd className="font-mono text-white mt-0.5 tabular-nums">
                    {emergencyPayload.lat}, {emergencyPayload.lng}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Speed before impact</dt>
                  <dd className="font-mono text-white mt-0.5 tabular-nums">
                    {emergencyPayload.speed_before_impact_kmh} km/h
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-slate-400">Timestamp</dt>
                  <dd className="font-mono text-white mt-0.5 tabular-nums">{emergencyPayload.time}</dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-slate-400">Recommended hospital</dt>
                  <dd className="font-semibold text-emerald-300 mt-0.5">
                    {emergencyPayload.recommended_hospital}
                  </dd>
                </div>
              </dl>
            </section>
          </div>

          {/* Right column: AI Severity Assessment + Smart Hospital Routing Map */}
          <div className="lg:col-span-6 space-y-4">
            {/* AI Severity Assessment Card */}
            <section className="rounded-3xl bg-white border border-slate-200 p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-red-600 shrink-0" />
                  <div>
                    <h2 className="font-bold text-base text-slate-900">AI Severity Assessment</h2>
                    <p className="text-xs text-slate-500">
                      {assessingSeverity
                        ? "Analyzing telemetry…"
                        : assessment?.source === "gemini"
                          ? "Gemini triage analysis"
                          : "Rule-based estimate (fallback)"}
                    </p>
                  </div>
                </div>
                <span
                  className={`px-3 py-1 rounded-xl text-xs font-extrabold whitespace-nowrap shrink-0 ${severityTone}`}
                >
                  {severityLabel}
                </span>
              </div>

              {assessingSeverity ? (
                <div className="py-4 flex items-center gap-2.5 text-sm text-slate-600">
                  <Loader2 className="w-4 h-4 animate-spin text-red-600" />
                  <span>Evaluating peak g-force, rotation, speed, time, and road type…</span>
                </div>
              ) : assessment ? (
                <>
                  <p className="text-sm text-slate-800 font-medium leading-relaxed">
                    {assessment.reason}
                  </p>
                  {assessment.fallbackNote && (
                    <p className="text-xs text-amber-700">{assessment.fallbackNote}</p>
                  )}

                  <div className="pt-3 border-t border-slate-100 space-y-2">
                    <h3 className="text-xs font-bold text-slate-500">
                      First-aid tips for bystanders
                    </h3>
                    <ol className="space-y-1.5">
                      {assessment.firstAidTips.map((tip, i) => (
                        <li key={i} className="text-sm text-slate-700 flex items-start gap-2">
                          <span className="font-mono text-xs font-bold text-red-600 mt-0.5 shrink-0">
                            {i + 1}.
                          </span>
                          <span>{tip}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                </>
              ) : null}
            </section>

            {/* Smart Trauma-Capable Hospital Routing Map */}
            <section className="rounded-3xl bg-white border border-slate-200 p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-bold text-base text-slate-900 flex items-center gap-2">
                    <HospitalIcon className="w-4 h-4 text-teal-700 shrink-0" />
                    <span>Smart Hospital Routing</span>
                  </h2>
                  <p className="text-xs text-slate-500">
                    Mumbai hospitals (sample data) · Haversine + trauma-level weighting
                  </p>
                </div>
              </div>

              <div className="rounded-2xl bg-teal-50/80 border border-teal-200 p-3.5 text-sm text-teal-950">
                <p className="font-bold">{routing.recommended.hospital.name}</p>
                <p className="text-xs text-teal-900 mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono tabular-nums">
                  <span>{routing.recommended.hospital.traumaLevel} Trauma</span>
                  <span aria-hidden="true">·</span>
                  <span>{routing.recommended.distanceKm} km</span>
                  <span aria-hidden="true">·</span>
                  <span>~{routing.recommended.etaMinutes} min ETA</span>
                </p>
                <p className="text-xs text-teal-900/90 mt-2 leading-relaxed">
                  {routing.explanation}
                </p>
              </div>

              <LeafletMap
                mode="route"
                riderLat={telemetry.lat}
                riderLng={telemetry.lng}
                riderLabel={telemetry.locationLabel}
                routing={routing}
                heightClass="h-64"
              />

              <div className="flex items-center justify-between gap-3 text-xs text-slate-600 pt-1">
                <span className="flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-slate-500" />
                  <span className="font-mono">{routing.recommended.hospital.phone}</span>
                </span>
                <span>Sample data · OSM tiles</span>
              </div>
            </section>

            <button
              type="button"
              onClick={onCloseToDashboard}
              className="w-full min-h-[52px] rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm transition-colors cursor-pointer"
            >
              View Live Incident on Authority Dashboard
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
