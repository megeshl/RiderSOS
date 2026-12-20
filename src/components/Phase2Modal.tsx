import { X, Cpu, Radio, BatteryCharging, ShieldCheck } from "lucide-react";

interface Phase2ModalProps {
  onClose: () => void;
}

export function Phase2Modal({ onClose }: Phase2ModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Phase 2 Helmet Sensor Coming Soon"
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[92vh] overflow-y-auto bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 bg-white/95 backdrop-blur-sm border-b border-slate-100 px-5 py-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-red-600">Phase 2 · Coming soon</p>
            <h2 className="font-extrabold text-lg text-slate-900">
              Hardware Helmet Sensor Module
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center cursor-pointer"
            aria-label="Close Phase 2 preview"
          >
            <X className="w-5 h-5 text-slate-700" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 aspect-[16/9]">
            <img
              src="/src/assets/images/helmet_sensor_module_1797750361079.jpg"
              alt="Exploded technical render of ESP32, IMU, Bluetooth, and GSM helmet sensor pod"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>

          <p className="text-sm text-slate-600 leading-relaxed">
            In severe crashes, the rider&apos;s phone can shatter or lose power before completing the countdown. Phase 2 pairs the app with a clip-on helmet pod that operates independently.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              {
                icon: Cpu,
                title: "ESP32 + 6-Axis IMU",
                desc: "Runs the same 3-stage Impact → Fall → Stillness sequence directly on the helmet.",
              },
              {
                icon: Radio,
                title: "GSM/LTE Fallback",
                desc: "Sends SMS coordinates and trauma alert directly if the paired phone is destroyed.",
              },
              {
                icon: ShieldCheck,
                title: "Bluetooth Low Energy",
                desc: "Links seamlessly with RiderSOS for ride state sync and dual-sensor verification.",
              },
              {
                icon: BatteryCharging,
                title: "Week-long Battery",
                desc: "Deep-sleep wake on motion with USB-C charging and IP65 monsoon-resistant shell.",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3.5 space-y-1"
                >
                  <div className="flex items-center gap-2 font-bold text-sm text-slate-900">
                    <Icon className="w-4 h-4 text-red-600 shrink-0" />
                    <span>{item.title}</span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>

          <p className="text-xs text-slate-500 text-center pt-1">
            Concept mockup only — hardware firmware is planned for Phase 2 after hackathon validation.
          </p>

          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[48px] rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm transition-colors cursor-pointer"
          >
            Back to Settings
          </button>
        </div>
      </div>
    </div>
  );
}
