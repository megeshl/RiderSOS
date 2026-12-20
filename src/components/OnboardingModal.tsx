import { useRef, useState } from "react";
import { ArrowRight, Clock, ShieldAlert, TrendingUp } from "lucide-react";

interface OnboardingModalProps {
  onSkip: () => void;
  onGetStarted: () => void;
}

const SLIDES = [
  {
    icon: ShieldAlert,
    kicker: "RiderSOS",
    stat: "21.6 → 36.3",
    statCaption: "deaths per 100 accidents (2005 to 2024)",
    title: "If a rider can't call for help, the phone does it for them.",
    body: "Crash severity is climbing fast. RiderSOS detects high-impact falls automatically and triggers emergency alerts even when the rider is unconscious.",
    showPhoto: true,
  },
  {
    icon: TrendingUp,
    kicker: "Who is most at risk",
    stat: "46.2%",
    statCaption: "of road deaths are two-wheeler occupants",
    title: "66.1% of victims are aged 18 to 45.",
    body: "Daily commuters, gig workers, and young riders carry the highest exposure on urban flyovers and highways — especially after dark.",
    showPhoto: false,
  },
  {
    icon: Clock,
    kicker: "The Golden Hour",
    stat: "First 60 min",
    statCaption: "decides survival after severe trauma",
    title: "Smart routing straight to trauma care.",
    body: "RiderSOS skips clinics without trauma units, notifies 108 and family contacts (simulated for demo), and includes AI triage with bystander first-aid steps.",
    showPhoto: false,
  },
];

export function OnboardingModal({ onSkip, onGetStarted }: OnboardingModalProps) {
  const [index, setIndex] = useState(0);
  const touchStartX = useRef<number | null>(null);

  const slide = SLIDES[index];
  const Icon = slide.icon;
  const isLast = index === SLIDES.length - 1;

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const dx = endX - touchStartX.current;
    touchStartX.current = null;
    if (dx < -45 && index < SLIDES.length - 1) setIndex(index + 1);
    else if (dx > 45 && index > 0) setIndex(index - 1);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#F6F7F9] flex flex-col justify-between px-5 py-6 overflow-y-auto"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <div className="max-w-lg w-full mx-auto flex items-center justify-between">
        <span className="font-extrabold text-lg tracking-tight text-slate-900">
          Rider<span className="text-red-600">SOS</span>
        </span>
        <button
          type="button"
          onClick={onSkip}
          className="min-h-[44px] px-3 text-sm font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
        >
          Skip
        </button>
      </div>

      <div className="max-w-lg w-full mx-auto my-auto py-4">
        <article className="rounded-3xl bg-white border border-slate-200 overflow-hidden shadow-sm">
          {slide.showPhoto ? (
            <div className="relative h-48 sm:h-56 bg-slate-900 overflow-hidden">
              <img
                src="/src/assets/images/onboarding_mumbai_rider_1797750362137.jpg"
                alt="Two-wheeler commuter riding on a Mumbai flyover at dusk"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/35 to-transparent" />
              <div className="absolute bottom-4 left-5 right-5 text-white">
                <p className="font-mono text-3xl sm:text-4xl font-extrabold tracking-tight tabular-nums">
                  {slide.stat}
                </p>
                <p className="text-xs sm:text-sm text-slate-200 mt-0.5">{slide.statCaption}</p>
              </div>
            </div>
          ) : (
            <div className="bg-red-600 text-white px-6 py-8 sm:py-10">
              <Icon className="w-8 h-8 text-red-100 mb-4" />
              <p className="font-mono text-4xl sm:text-5xl font-extrabold tracking-tight tabular-nums">
                {slide.stat}
              </p>
              <p className="text-sm text-red-100 mt-1.5 font-medium">{slide.statCaption}</p>
            </div>
          )}

          <div className="p-6 space-y-2.5">
            <p className="text-xs font-bold text-red-600">{slide.kicker}</p>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 leading-snug text-balance">
              {slide.title}
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">{slide.body}</p>
          </div>
        </article>

        {/* Swipeable pagination dots */}
        <div className="mt-5 flex items-center justify-center gap-2">
          {SLIDES.map((s, i) => (
            <button
              key={s.kicker}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`Show card ${i + 1}`}
              className={`h-2 rounded-full transition-all cursor-pointer ${
                i === index ? "w-7 bg-red-600" : "w-2 bg-slate-300 hover:bg-slate-400"
              }`}
            />
          ))}
        </div>
      </div>

      <div className="max-w-lg w-full mx-auto pb-safe">
        {isLast ? (
          <button
            type="button"
            onClick={onGetStarted}
            className="w-full min-h-[56px] rounded-2xl bg-red-600 hover:bg-red-700 text-white font-bold text-base flex items-center justify-center gap-2 shadow-lg shadow-red-600/20 active:scale-[0.98] transition-all cursor-pointer"
          >
            <span>Get started</span>
            <ArrowRight className="w-5 h-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setIndex(index + 1)}
            className="w-full min-h-[56px] rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-base flex items-center justify-center gap-2 active:scale-[0.98] transition-all cursor-pointer"
          >
            <span>Next</span>
            <ArrowRight className="w-5 h-5" />
          </button>
        )}
      </div>
    </div>
  );
}
