import { useEffect, useRef } from "react";
import L from "leaflet";
import { CrashIncident, HospitalRoutingResult } from "../types";
import { BlackSpotSummary } from "../data/mockIncidents";

interface RouteMapProps {
  mode: "route";
  riderLat: number;
  riderLng: number;
  riderLabel: string;
  routing: HospitalRoutingResult;
  heightClass?: string;
}

interface DashboardMapProps {
  mode: "dashboard";
  incidents: CrashIncident[];
  blackSpots: BlackSpotSummary[];
  focusSpot?: { lat: number; lng: number; key: number } | null;
  heightClass?: string;
}

type LeafletMapProps = RouteMapProps | DashboardMapProps;

function createPinIcon(color: string, label: string, size = 28): L.DivIcon {
  return L.divIcon({
    className: "ridersos-custom-marker",
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${color};border:3px solid #ffffff;box-shadow:0 3px 10px rgba(15,23,42,0.35);display:flex;align-items:center;justify-content:center;color:#fff;font-weight:800;font-size:${Math.round(size * 0.42)}px;font-family:'Plus Jakarta Sans',sans-serif;">${label}</div>`,
  });
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Interactive Leaflet + OpenStreetMap map (zero API keys required).
 * Supports both Alert Flow hospital routing and Authority Dashboard black-spot view.
 */
export function LeafletMap(props: LeafletMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      zoomControl: true,
      scrollWheelZoom: false,
      attributionControl: true,
    }).setView([19.105, 72.865], 12);

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap",
      maxZoom: 18,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    // Ensure proper layout after animated screen mounts
    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 180);

    return () => {
      window.clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    if (props.mode === "route") {
      const { riderLat, riderLng, riderLabel, routing } = props;
      const rec = routing.recommended.hospital;
      const near = routing.nearestOverall.hospital;

      // Dashed line to skipped non-trauma clinic (if applicable)
      if (routing.skippedNearestNonTrauma) {
        L.polyline(
          [
            [riderLat, riderLng],
            [near.lat, near.lng],
          ],
          { color: "#94a3b8", weight: 2.5, dashArray: "5, 6", opacity: 0.9 }
        ).addTo(group);

        L.marker([near.lat, near.lng], {
          icon: createPinIcon("#64748b", "×", 24),
        })
          .bindPopup(
            `<strong>${escapeHtml(near.name)}</strong><br/>${routing.nearestOverall.distanceKm} km away · <em>No trauma unit (skipped)</em>`
          )
          .addTo(group);
      }

      // Main route line to recommended trauma-capable hospital
      L.polyline(
        [
          [riderLat, riderLng],
          [rec.lat, rec.lng],
        ],
        { color: "#dc2626", weight: 4, opacity: 0.92 }
      ).addTo(group);

      // Rider marker
      L.marker([riderLat, riderLng], {
        icon: createPinIcon("#dc2626", "!", 32),
      })
        .bindPopup(`<strong>Crash Location</strong><br/>${escapeHtml(riderLabel)}`)
        .addTo(group);

      // Recommended hospital marker
      L.marker([rec.lat, rec.lng], {
        icon: createPinIcon("#0f766e", "H", 32),
      })
        .bindPopup(
          `<strong>${escapeHtml(rec.name)}</strong><br/>${escapeHtml(rec.traumaLevel)} Trauma · ${routing.recommended.distanceKm} km · ~${routing.recommended.etaMinutes} min ETA<br/><span style="color:#64748b">Sample data</span>`
        )
        .addTo(group);

      const boundsPoints: L.LatLngExpression[] = [
        [riderLat, riderLng],
        [rec.lat, rec.lng],
      ];
      if (routing.skippedNearestNonTrauma) {
        boundsPoints.push([near.lat, near.lng]);
      }

      map.fitBounds(L.latLngBounds(boundsPoints), { padding: [46, 46], maxZoom: 15 });
    } else {
      const { incidents, blackSpots } = props;

      // Soft heat-ring circles for Top 3 black spots
      blackSpots.forEach((spot, index) => {
        L.circle([spot.lat, spot.lng], {
          radius: 900,
          color: "#dc2626",
          weight: index === 0 ? 2 : 1.5,
          fillColor: "#dc2626",
          fillOpacity: index === 0 ? 0.16 : 0.1,
          dashArray: "4, 4",
        })
          .bindPopup(
            `<strong>#${index + 1} Black Spot: ${escapeHtml(spot.name)}</strong><br/>${spot.count} incidents · ${spot.highSeverityCount} high severity · ${spot.nightSharePct}% at night`
          )
          .addTo(group);
      });

      // Individual incident markers
      incidents.forEach((inc) => {
        const isLive = Boolean(inc.isLiveDemo);
        const color =
          inc.status === "False Alarm"
            ? "#94a3b8"
            : inc.severity === "High"
              ? "#dc2626"
              : inc.severity === "Medium"
                ? "#d97706"
                : "#2563eb";

        const circle = L.circleMarker([inc.lat, inc.lng], {
          radius: isLive ? 9 : inc.severity === "High" ? 6 : 5,
          fillColor: color,
          color: isLive ? "#0f172a" : "#ffffff",
          weight: isLive ? 3 : 1.5,
          fillOpacity: inc.status === "False Alarm" ? 0.5 : 0.9,
        });

        const formattedTime = new Date(inc.timestamp).toLocaleString("en-IN", {
          day: "numeric",
          month: "short",
          hour: "2-digit",
          minute: "2-digit",
        });

        circle.bindPopup(
          `<strong>${escapeHtml(inc.locationLabel)}</strong>${isLive ? " (LIVE)" : ""}<br/>` +
            `${escapeHtml(inc.severity)} severity · ${escapeHtml(inc.timeOfDay)} · ${escapeHtml(inc.status)}<br/>` +
            `<span style="color:#64748b">${formattedTime}${inc.responseTimeMinutes !== null ? ` · ${inc.responseTimeMinutes} min` : ""}</span>`
        );
        circle.addTo(group);
      });

      if (!props.focusSpot) {
        const allPts: L.LatLngExpression[] = blackSpots.map((s) => [s.lat, s.lng]);
        if (allPts.length > 0) {
          map.fitBounds(L.latLngBounds(allPts), { padding: [36, 36], maxZoom: 13 });
        }
      }
    }

    window.setTimeout(() => map.invalidateSize(), 120);
  }, [props]);

  useEffect(() => {
    if (props.mode !== "dashboard" || !props.focusSpot || !mapRef.current) return;
    mapRef.current.flyTo([props.focusSpot.lat, props.focusSpot.lng], 14, {
      duration: 0.65,
    });
  }, [props.mode, props.mode === "dashboard" ? props.focusSpot?.key : null]);

  return (
    <div
      ref={containerRef}
      className={`w-full overflow-hidden rounded-2xl border border-slate-200 ${props.heightClass ?? "h-64"}`}
    />
  );
}
