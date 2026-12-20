import { Hospital, HospitalRoutingResult, RankedHospital, TraumaLevel } from "../types";

const EARTH_RADIUS_KM = 6371;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Great-circle Haversine distance in kilometers.
 */
export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
}

/**
 * Distance bonus (in effective km) awarded to higher trauma-care tiers
 * so a slightly farther Level 1 trauma center beats a nearby basic clinic.
 */
const TRAUMA_DISTANCE_BONUS_KM: Record<TraumaLevel, number> = {
  "Level 1": 2.4,
  "Level 2": 1.2,
  "Level 3": 0.4,
  none: -999,
};

function estimateCityAmbulanceEtaMinutes(distanceKm: number): number {
  // Average urban emergency ambulance speed ~24 km/h + 2 min dispatch prep
  return Math.max(3, Math.round((distanceKm / 24) * 60 + 2));
}

function rankHospital(hospital: Hospital, lat: number, lng: number): RankedHospital {
  const distanceKm = haversineDistanceKm(lat, lng, hospital.lat, hospital.lng);
  const bonus = TRAUMA_DISTANCE_BONUS_KM[hospital.traumaLevel];
  return {
    hospital,
    distanceKm: Number(distanceKm.toFixed(1)),
    etaMinutes: estimateCityAmbulanceEtaMinutes(distanceKm),
    effectiveScoreKm: Number((distanceKm - bonus).toFixed(2)),
  };
}

/**
 * Smart trauma-capable hospital routing algorithm:
 * 1. Compute distance to ALL hospitals to know the nearest overall facility.
 * 2. Filter out hospitals without trauma capability (traumaLevel === "none" or !hasEmergency).
 * 3. Rank trauma-capable hospitals by Haversine distance with a bonus for higher trauma level.
 */
export function selectBestTraumaHospital(
  lat: number,
  lng: number,
  hospitals: Hospital[]
): HospitalRoutingResult {
  const allRankedByDistance = hospitals
    .map((h) => rankHospital(h, lat, lng))
    .sort((a, b) => a.distanceKm - b.distanceKm);

  const nearestOverall = allRankedByDistance[0];

  const traumaCapable = allRankedByDistance
    .filter((entry) => entry.hospital.traumaLevel !== "none" && entry.hospital.hasEmergency)
    .sort((a, b) => a.effectiveScoreKm - b.effectiveScoreKm);

  const recommended = traumaCapable[0] ?? nearestOverall;
  const skippedNearestNonTrauma =
    nearestOverall.hospital.id !== recommended.hospital.id &&
    nearestOverall.hospital.traumaLevel === "none";

  let explanation: string;
  if (skippedNearestNonTrauma) {
    explanation = `Nearest facility (${nearestOverall.hospital.name}) is ${nearestOverall.distanceKm} km away but has no trauma unit — routing to ${recommended.hospital.name} (${recommended.distanceKm} km, ${recommended.hospital.traumaLevel}).`;
  } else if (nearestOverall.hospital.id !== recommended.hospital.id) {
    explanation = `Skipped closer ${nearestOverall.hospital.traumaLevel} hospital (${nearestOverall.distanceKm} km) for higher-capability ${recommended.hospital.traumaLevel} trauma care at ${recommended.hospital.name} (${recommended.distanceKm} km).`;
  } else {
    explanation = `${recommended.hospital.name} is the closest ${recommended.hospital.traumaLevel} trauma-capable center (${recommended.distanceKm} km, ~${recommended.etaMinutes} min ETA).`;
  }

  return {
    recommended,
    nearestOverall,
    alternatives: traumaCapable.slice(1, 4),
    skippedNearestNonTrauma,
    explanation,
  };
}
