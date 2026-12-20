import { useEffect, useState } from "react";
import { AlertTriangle, Volume2, VolumeX, CheckCircle2, PhoneCall } from "lucide-react";
import { emergencyAlarm } from "../engine/alarmAudio";
import { CrashTelemetry } from "../types";

interface ConfirmScreenProps {
  telemetry: CrashTelemetry;
  onCancelFalseAlarm: () => void;
  onConfirmNeedHelp: () => void;
}

const COUNTDOWN_SECONDS = 20;

export function ConfirmScreen({
  telemetry,
  onCancelFalseAlarm,
  onConfirmNeedHelp,
}: ConfirmScreenProps) {
  const [secondsLeft, setSecondsLeft] = useState(COUNTDOWN_SECONDS);
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    emergencyAlarm.start();
    return () => {
      emergencyAlarm.stop();
    };
  }, []);

  useEffect(() => {
    if (secondsLeft <= 0) {
      emergencyAlarm.stop();
      onConfirmNeedHelp();
      return;
    }
    const timer = window.setTimeout(() => {
      setSecondsLeft((prev) => prev - 1);
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [secondsLeft, onConfirmNeedHelp]);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    emergencyAlarm.setMuted(next);
  };

  const progress = secondsLeft / COUNTDOWN_SECONDS;
  const radius = 84;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-label="Crash detected confirmation countdown"
      className="fixed inset-0 z-50 flex flex-col justify-between bg-red-600 text-white px-5 py-6 overflow-y-auto"
    >
      {/* Top bar */}
      <div className="flex items-center justify-between max-w-lg w-full mx-auto">
        <div className="flex items-center gap-2 font-bold text-sm tracking-tight">
          <AlertTriangle className="w-5 h-5" />
          <span>Crash Detected</span>
        </div>
        <button
          type="button"
          onClick={toggleMute}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white/15 hover:bg-white/25 transition-colors px-3 gap-1.5 text-sm font-semibold whitespace-nowrap shrink-0"
          aria-label={muted ? "Unmute alarm sound" : "Mute alarm sound"}
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          <span>{muted ? "Muted" : "Alarm on"}</span>
        </button>
      </div>

      {/* Center countdown ring */}
      <div className="flex flex-col items-center text-center my-auto py-6 max-w-lg w-full mx-auto">
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-balance">
          Are you okay?
        </h1>
        <p className="mt-2 text-red-100 text-base max-w-sm">
          Impact, fall, and stillness sequence detected. Sending emergency alerts automatically if you don&apos;t respond.
        </p>

        <div className="relative mt-8 flex items-center justify-center">
          <svg className="w-52 h-52 -rotate-90" viewBox="0 0 200 200" aria-hidden="true">
            <circle
              cx="100"
              cy="100"
              r={radius}
              fill="none"
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="12"
            />
            <circle
              cx="100"
              cy="100"
              r={radius}
              fill="none"
              stroke="#ffffff"
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              style={{ transition: "stroke-dashoffset 0.9s linear" }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-mono text-6xl font-bold tabular-nums leading-none">
              {secondsLeft}
            </span>
            <span className="mt-1 text-xs font-semibold text-red-100">seconds left</span>
          </div>
        </div>

        <div className="mt-6 flex items-center gap-3 text-sm text-red-100 font-mono tabular-nums">
          <span>{telemetry.peakGForce.toFixed(1)} g peak</span>
          <span aria-hidden="true">·</span>
          <span>{Math.round(telemetry.peakRotationDegPerSec)} deg/s</span>
          <span aria-hidden="true">·</span>
          <span>{Math.round(telemetry.speedBeforeImpactKmh)} km/h</span>
        </div>
      </div>

      {/* Bottom thumb-zone giant CTAs */}
      <div className="flex flex-col gap-3 max-w-lg w-full mx-auto pb-safe">
        <button
          type="button"
          onClick={() => {
            emergencyAlarm.stop();
            onCancelFalseAlarm();
          }}
          className="w-full min-h-[68px] rounded-2xl bg-white text-slate-900 font-extrabold text-xl tracking-tight flex items-center justify-center gap-2.5 shadow-xl active:scale-[0.98] transition-transform cursor-pointer"
        >
          <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
          <span>I&apos;M OK – CANCEL</span>
        </button>

        <button
          type="button"
          onClick={() => {
            emergencyAlarm.stop();
            onConfirmNeedHelp();
          }}
          className="w-full min-h-[56px] rounded-2xl bg-slate-950 text-white font-bold text-base flex items-center justify-center gap-2 hover:bg-slate-900 active:scale-[0.98] transition-transform cursor-pointer"
        >
          <PhoneCall className="w-5 h-5 shrink-0" />
          <span>I NEED HELP</span>
        </button>
      </div>
    </div>
  );
}
