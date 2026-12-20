import { useMemo, useState } from "react";
import { MapPin, Moon, Sun, AlertTriangle } from "lucide-react";
import { CrashIncident } from "../types";
import { computeTopBlackSpots } from "../data/mockIncidents";
import { LeafletMap } from "./LeafletMap";

interface DashboardViewProps {
  incidents: CrashIncident[];
}

type DashboardFilter = "all" | "night" | "day" | "high";

export function DashboardView({ incidents }: DashboardViewProps) {
  const [filter, setFilter] = useState<DashboardFilter>("all");
  const [focusSpot, setFocusSpot] = useState<{ lat: number; lng: number; key: number } | null>(null);

  const filtered = useMemo(() => {
    if (filter === "night") return incidents.filter((i) => i.timeOfDay === "Night");
    if (filter === "day") return incidents.filter((i) => i.timeOfDay === "Day");
    if (filter === "high") return incidents.filter((i) => i.severity === "High");
    return incidents;
  }, [incidents, filter]);

  const stats = useMemo(() => {
    const valid = incidents.filter((i) => i.status !== "False Alarm");
    const falseAlarms = incidents.length - valid.length;
    const timed = valid.filter((i) => i.responseTimeMinutes !== null);
    const avgResponse =
      timed.length > 0
        ? timed.reduce((sum, i) => sum + (i.responseTimeMinutes ?? 0), 0) / timed.length
        : 0;
    const nightCount = valid.filter((i) => i.timeOfDay === "Night").length;
    const dayCount = valid.length - nightCount;
    const nightPct = valid.length > 0 ? Math.round((nightCount / valid.length) * 100) : 0;
    const dayPct = 100 - nightPct;
    const liveCount = incidents.filter((i) => i.isLiveDemo).length;
    return {
      total: incidents.length,
      confirmed: valid.length,
      falseAlarms,
      avgResponse: avgResponse.toFixed(1),
      nightCount,
      dayCount,
      nightPct,
      dayPct,
      liveCount,
    };
  }, [incidents]);

  const topBlackSpots = useMemo(() => computeTopBlackSpots(incidents), [incidents]);

  const handleFocusSpot = (lat: number, lng: number) => {
    setFocusSpot({ lat, lng, key: Date.now() });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Authority Dashboard
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Seeded Mumbai crash data (sample) · Live rider alerts appear automatically
            {stats.liveCount > 0 ? ` · ${stats.liveCount} live demo event${stats.liveCount === 1 ? "" : "s"}` : ""}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl">
          {(
            [
              ["all", "All"],
              ["night", "Night"],
              ["day", "Day"],
              ["high", "High"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter === key
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Summary Row */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <p className="text-xs font-medium text-slate-500">Total Incidents</p>
          <p className="mt-1 font-mono text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {stats.total}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            {stats.confirmed} alerts · {stats.falseAlarms} cancelled
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-4">
          <p className="text-xs font-medium text-slate-500">Avg Response Time</p>
          <p className="mt-1 font-mono text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
            {stats.avgResponse} <span className="text-base font-semibold text-slate-500">min</span>
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Confirmed dispatches</p>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-4 col-span-2">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Night vs Day Split</span>
            <span className="font-mono text-slate-700 tabular-nums">
              {stats.nightPct}% night · {stats.dayPct}% day
            </span>
          </div>
          <div className="mt-3 h-3 w-full rounded-full overflow-hidden flex bg-slate-100">
            <div
              className="bg-slate-900 h-full transition-all duration-300"
              style={{ width: `${stats.nightPct}%` }}
            />
            <div
              className="bg-amber-400 h-full transition-all duration-300"
              style={{ width: `${stats.dayPct}%` }}
            />
          </div>
          <div className="mt-2.5 flex items-center justify-between text-xs text-slate-600 tabular-nums">
            <span className="flex items-center gap-1.5">
              <Moon className="w-3.5 h-3.5 text-slate-700" />
              <span>{stats.nightCount} night crashes</span>
            </span>
            <span className="flex items-center gap-1.5">
              <Sun className="w-3.5 h-3.5 text-amber-600" />
              <span>{stats.dayCount} day crashes</span>
            </span>
          </div>
        </div>
      </section>

      {/* Map + Top 3 Black Spots */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <section className="lg:col-span-8 rounded-3xl bg-white border border-slate-200 p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-bold text-base text-slate-900">Incident Cluster Map</h2>
              <p className="text-xs text-slate-500">
                Showing {filtered.length} incidents · Red dashed rings mark Top 3 black spots
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-slate-600">
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-red-600 inline-block" />
                High
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" />
                Med
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-600 inline-block" />
                Low
              </span>
            </div>
          </div>

          <LeafletMap
            mode="dashboard"
            incidents={filtered}
            blackSpots={topBlackSpots}
            focusSpot={focusSpot}
            heightClass="h-80 sm:h-96"
          />
        </section>

        <section className="lg:col-span-4 rounded-3xl bg-white border border-slate-200 p-5 space-y-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
            <h2 className="font-bold text-base text-slate-900">Top 3 Black Spots</h2>
          </div>
          <p className="text-xs text-slate-500">Tap any zone to zoom the map directly onto it.</p>

          <ol className="divide-y divide-slate-100">
            {topBlackSpots.map((spot, idx) => (
              <li key={spot.name} className="py-3 first:pt-1 last:pb-0">
                <button
                  type="button"
                  onClick={() => handleFocusSpot(spot.lat, spot.lng)}
                  className="w-full text-left group cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-slate-900 group-hover:text-red-700 transition-colors flex items-center gap-1.5">
                        <span className="font-mono text-red-600">0{idx + 1}.</span>
                        <span className="truncate">{spot.name}</span>
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1">
                        <MapPin className="w-3 h-3 shrink-0" />
                        <span className="truncate">{spot.corridor}</span>
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                        {spot.count}
                      </span>
                      <p className="text-[11px] text-slate-500">crashes</p>
                    </div>
                  </div>
                  <p className="mt-1.5 text-[11px] text-slate-600 tabular-nums">
                    {spot.highSeverityCount} high severity · {spot.nightSharePct}% night · {spot.avgResponseMinutes} min avg
                  </p>
                </button>
              </li>
            ))}
          </ol>
        </section>
      </div>

      {/* Recent Incidents Table */}
      <section className="rounded-3xl bg-white border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
          <h2 className="font-bold text-base text-slate-900">Recent Incidents</h2>
          <span className="text-xs text-slate-500">Showing latest {Math.min(18, filtered.length)} of {filtered.length}</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100 text-xs font-semibold text-slate-500">
                <th className="py-3 px-4 whitespace-nowrap">Time</th>
                <th className="py-3 px-4">Location</th>
                <th className="py-3 px-4 whitespace-nowrap">Status</th>
                <th className="py-3 px-4 whitespace-nowrap text-right">Response</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.slice(0, 18).map((inc) => {
                const timeStr = new Date(inc.timestamp).toLocaleString("en-IN", {
                  day: "numeric",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                });
                return (
                  <tr
                    key={inc.id}
                    className={inc.isLiveDemo ? "bg-red-50/60" : "hover:bg-slate-50/70"}
                  >
                    <td className="py-3 px-4 font-mono text-xs text-slate-600 whitespace-nowrap tabular-nums">
                      {timeStr}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-900 text-xs sm:text-sm">
                        {inc.locationLabel}
                        {inc.isLiveDemo ? " · Live Demo" : ""}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {inc.severity} · {inc.timeOfDay} · {inc.locationType}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold whitespace-nowrap">
                      <span
                        className={
                          inc.status === "Alert Sent" || inc.status === "Dispatched"
                            ? "text-red-700"
                            : inc.status === "Queued (Offline)"
                              ? "text-amber-700"
                              : inc.status === "False Alarm"
                                ? "text-slate-500"
                                : "text-emerald-700"
                        }
                      >
                        {inc.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-700 text-right whitespace-nowrap tabular-nums">
                      {inc.responseTimeMinutes !== null ? `${inc.responseTimeMinutes} min` : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
