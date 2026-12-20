import { CrashIncident, IncidentStatus, SeverityLevel } from "../types";

export interface BlackSpotDefinition {
  id: string;
  name: string;
  corridor: string;
  lat: number;
  lng: number;
  radiusMeters: number;
  locationType: CrashIncident["locationType"];
}

export const MUMBAI_BLACK_SPOTS: BlackSpotDefinition[] = [
  {
    id: "bs-weh-andheri",
    name: "WEH Andheri Flyover",
    corridor: "Western Express Highway",
    lat: 19.1192,
    lng: 72.8548,
    radiusMeters: 950,
    locationType: "Highway flyover",
  },
  {
    id: "bs-eeh-sion",
    name: "Sion Junction Merge",
    corridor: "Eastern Express Highway",
    lat: 19.0432,
    lng: 72.8635,
    radiusMeters: 900,
    locationType: "Urban arterial",
  },
  {
    id: "bs-jvlr-powai",
    name: "JVLR Powai Curve",
    corridor: "Jogeshwari–Vikhroli Link Rd",
    lat: 19.1228,
    lng: 72.9045,
    radiusMeters: 1000,
    locationType: "Suburban junction",
  },
];

// Deterministic PRNG so the hackathon demo dashboard looks identical on every reset
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SAMPLE_RIDERS = [
  "Vikram Deshmukh",
  "Sneha Nair",
  "Karan Patil",
  "Ananya Joshi",
  "Siddharth Rao",
  "Neha Verma",
  "Aditya Iyer",
  "Pooja Sawant",
  "Ritesh Gupta",
  "Tanvi Shah",
  "Omkar Shinde",
  "Meera Menon",
];

const HOSPITALS_BY_CLUSTER: Record<string, string> = {
  "WEH Andheri Flyover": "Dr. R. N. Cooper Municipal Trauma Centre",
  "Sion Junction Merge": "Lokmanya Tilak Municipal (Sion) Trauma Centre",
  "JVLR Powai Curve": "Dr. L. H. Hiranandani Hospital",
};

/**
 * Generates 60 deterministic mock crash incidents clustered around 3 black spots
 * (plus a few rural/suburban edge cases) for the Authority Dashboard.
 */
export function generateSeedIncidents(): CrashIncident[] {
  const rand = mulberry32(20261219);
  const incidents: CrashIncident[] = [];
  const now = Date.now();

  // Weighted cluster distribution across the 3 black spots (24, 20, 16 = 60)
  const clusterCounts: Array<[BlackSpotDefinition, number]> = [
    [MUMBAI_BLACK_SPOTS[0], 24],
    [MUMBAI_BLACK_SPOTS[1], 20],
    [MUMBAI_BLACK_SPOTS[2], 16],
  ];

  let idx = 1;
  for (const [spot, count] of clusterCounts) {
    for (let i = 0; i < count; i++) {
      const angle = rand() * Math.PI * 2;
      const spread = (rand() * 0.65 + 0.1) * 0.0095;
      const lat = spot.lat + Math.sin(angle) * spread;
      const lng = spot.lng + Math.cos(angle) * spread * 1.05;

      const isNight = rand() < 0.44;
      const isRuralEdge = i >= count - 3 && rand() < 0.7;
      const severityRoll = rand();
      const severity: SeverityLevel =
        severityRoll < 0.36 ? "High" : severityRoll < 0.76 ? "Medium" : "Low";

      const statusRoll = rand();
      let status: IncidentStatus = "Resolved";
      if (statusRoll < 0.12) status = "False Alarm";
      else if (statusRoll < 0.25) status = "Dispatched";
      else if (statusRoll < 0.4) status = "Alert Sent";

      const hoursAgo = Math.floor(rand() * 24 * 28) + i * 2;
      const ts = new Date(now - hoursAgo * 3600 * 1000);
      if (isNight) {
        ts.setHours(Math.floor(rand() * 5) + 20 > 23 ? Math.floor(rand() * 5) : 20 + Math.floor(rand() * 4));
      } else {
        ts.setHours(7 + Math.floor(rand() * 11));
      }

      const responseTimeMinutes =
        status === "False Alarm"
          ? null
          : Number((6.2 + rand() * (isNight ? 9.8 : 7.5) + (isRuralEdge ? 3.4 : 0)).toFixed(1));

      const peakGForce =
        severity === "High"
          ? Number((5.2 + rand() * 3.8).toFixed(1))
          : severity === "Medium"
            ? Number((3.8 + rand() * 1.6).toFixed(1))
            : Number((2.9 + rand() * 1.0).toFixed(1));

      const speedBeforeImpactKmh =
        severity === "High"
          ? Math.round(52 + rand() * 38)
          : severity === "Medium"
            ? Math.round(34 + rand() * 24)
            : Math.round(18 + rand() * 18);

      incidents.push({
        id: `INC-${String(1000 + idx).padStart(4, "0")}`,
        timestamp: ts.toISOString(),
        riderName: SAMPLE_RIDERS[Math.floor(rand() * SAMPLE_RIDERS.length)],
        lat: Number(lat.toFixed(5)),
        lng: Number(lng.toFixed(5)),
        locationLabel: isRuralEdge ? `${spot.name} (Outer Approach)` : spot.name,
        areaCluster: spot.name,
        locationType: isRuralEdge ? "Rural stretch" : spot.locationType,
        timeOfDay: isNight ? "Night" : "Day",
        severity,
        status,
        responseTimeMinutes,
        peakGForce,
        speedBeforeImpactKmh,
        recommendedHospitalName: HOSPITALS_BY_CLUSTER[spot.name],
      });
      idx++;
    }
  }

  return incidents.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
}

export interface BlackSpotSummary {
  name: string;
  corridor: string;
  lat: number;
  lng: number;
  count: number;
  highSeverityCount: number;
  nightSharePct: number;
  avgResponseMinutes: number;
}

export function computeTopBlackSpots(incidents: CrashIncident[]): BlackSpotSummary[] {
  const realIncidents = incidents.filter((inc) => inc.status !== "False Alarm");

  return MUMBAI_BLACK_SPOTS.map((spot) => {
    const group = realIncidents.filter((inc) => inc.areaCluster === spot.name);
    const highSeverityCount = group.filter((inc) => inc.severity === "High").length;
    const nightCount = group.filter((inc) => inc.timeOfDay === "Night").length;
    const timed = group.filter((inc) => inc.responseTimeMinutes !== null);
    const avgResp =
      timed.length > 0
        ? timed.reduce((sum, item) => sum + (item.responseTimeMinutes ?? 0), 0) / timed.length
        : 0;

    return {
      name: spot.name,
      corridor: spot.corridor,
      lat: spot.lat,
      lng: spot.lng,
      count: group.length,
      highSeverityCount,
      nightSharePct: group.length > 0 ? Math.round((nightCount / group.length) * 100) : 0,
      avgResponseMinutes: Number(avgResp.toFixed(1)),
    };
  }).sort((a, b) => b.count - a.count);
}
