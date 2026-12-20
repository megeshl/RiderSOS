import { CrashIncident, OfflineQueuedAlert, RiderSettings } from "../types";

const KEYS = {
  settings: "ridersos_settings_v1",
  incidents: "ridersos_incidents_v1",
  queue: "ridersos_offline_queue_v1",
  onboardingDone: "ridersos_onboarding_done_v1",
} as const;

export const DEFAULT_SETTINGS: RiderSettings = {
  riderName: "Aarav Mehta",
  contacts: [
    { id: "c1", name: "Priya Mehta", phone: "+91 98201 44120" },
    { id: "c2", name: "Rohan Kulkarni", phone: "+91 98193 77812" },
  ],
};

export function loadSettings(): RiderSettings {
  try {
    const raw = localStorage.getItem(KEYS.settings);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<RiderSettings>;
    if (!parsed || typeof parsed.riderName !== "string" || !Array.isArray(parsed.contacts)) {
      return DEFAULT_SETTINGS;
    }
    const validContacts = parsed.contacts
      .filter((c) => c && typeof c.name === "string" && typeof c.phone === "string")
      .slice(0, 3);
    return {
      riderName: parsed.riderName.trim() || DEFAULT_SETTINGS.riderName,
      contacts: validContacts.length > 0 ? validContacts : DEFAULT_SETTINGS.contacts,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: RiderSettings): void {
  try {
    localStorage.setItem(KEYS.settings, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors in restricted preview contexts
  }
}

export function loadStoredIncidents(): CrashIncident[] | null {
  try {
    const raw = localStorage.getItem(KEYS.incidents);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    return parsed as CrashIncident[];
  } catch {
    return null;
  }
}

export function saveIncidents(incidents: CrashIncident[]): void {
  try {
    localStorage.setItem(KEYS.incidents, JSON.stringify(incidents));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadOfflineQueue(): OfflineQueuedAlert[] {
  try {
    const raw = localStorage.getItem(KEYS.queue);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as OfflineQueuedAlert[]) : [];
  } catch {
    return [];
  }
}

export function saveOfflineQueue(queue: OfflineQueuedAlert[]): void {
  try {
    localStorage.setItem(KEYS.queue, JSON.stringify(queue));
  } catch {
    // Ignore storage quota errors
  }
}

export function isOnboardingDone(): boolean {
  try {
    return localStorage.getItem(KEYS.onboardingDone) === "true";
  } catch {
    return false;
  }
}

export function markOnboardingDone(): void {
  try {
    localStorage.setItem(KEYS.onboardingDone, "true");
  } catch {
    // Ignore storage errors
  }
}

export function clearDemoStorage(): void {
  try {
    localStorage.removeItem(KEYS.incidents);
    localStorage.removeItem(KEYS.queue);
    localStorage.removeItem(KEYS.settings);
    localStorage.removeItem(KEYS.onboardingDone);
  } catch {
    // Ignore storage errors
  }
}
