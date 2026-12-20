import { useState } from "react";
import { Check, Cpu, Plus, Trash2, User, ChevronRight, Sparkles } from "lucide-react";
import { EmergencyContact, RiderSettings } from "../types";

interface SettingsViewProps {
  settings: RiderSettings;
  onSaveSettings: (next: RiderSettings) => void;
  onOpenPhase2: () => void;
  onReplayOnboarding: () => void;
}

export function SettingsView({
  settings,
  onSaveSettings,
  onOpenPhase2,
  onReplayOnboarding,
}: SettingsViewProps) {
  const [riderName, setRiderName] = useState(settings.riderName);
  const [contacts, setContacts] = useState<EmergencyContact[]>(settings.contacts);
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const updateContact = (id: string, field: "name" | "phone", value: string) => {
    setContacts((prev) => prev.map((c) => (c.id === id ? { ...c, [field]: value } : c)));
    setSavedFeedback(false);
    setErrorMsg(null);
  };

  const addContact = () => {
    if (contacts.length >= 3) return;
    setContacts((prev) => [
      ...prev,
      { id: `c-${Date.now()}`, name: "", phone: "" },
    ]);
    setSavedFeedback(false);
  };

  const removeContact = (id: string) => {
    if (contacts.length <= 1) return;
    setContacts((prev) => prev.filter((c) => c.id !== id));
    setSavedFeedback(false);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = riderName.trim();
    if (!trimmedName) {
      setErrorMsg("Please enter the rider name.");
      return;
    }
    const cleanContacts = contacts
      .map((c) => ({ ...c, name: c.name.trim(), phone: c.phone.trim() }))
      .filter((c) => c.name.length > 0 && c.phone.length > 0);

    if (cleanContacts.length === 0) {
      setErrorMsg("Add at least one emergency contact with a name and phone number.");
      return;
    }

    onSaveSettings({
      riderName: trimmedName,
      contacts: cleanContacts.slice(0, 3),
    });
    setContacts(cleanContacts.slice(0, 3));
    setErrorMsg(null);
    setSavedFeedback(true);
    window.setTimeout(() => setSavedFeedback(false), 2600);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      <form
        onSubmit={handleSave}
        className="lg:col-span-7 rounded-3xl bg-white border border-slate-200 p-5 sm:p-6 space-y-5"
      >
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Rider &amp; Emergency Contacts
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Saved locally on this device so alerts work immediately even without a backend.
          </p>
        </div>

        <label className="block space-y-1.5">
          <span className="text-sm font-semibold text-slate-800 flex items-center gap-1.5">
            <User className="w-4 h-4 text-slate-500" />
            <span>Rider full name</span>
          </span>
          <input
            type="text"
            value={riderName}
            onChange={(e) => {
              setRiderName(e.target.value);
              setSavedFeedback(false);
            }}
            placeholder="e.g. Aarav Mehta"
            className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-red-600 focus:border-red-600"
          />
        </label>

        <div className="space-y-3 pt-2 border-t border-slate-100">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900">
              Emergency contacts ({contacts.length}/3)
            </h2>
            {contacts.length < 3 && (
              <button
                type="button"
                onClick={addContact}
                className="min-h-[38px] px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-800 flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add contact</span>
              </button>
            )}
          </div>

          <div className="space-y-3">
            {contacts.map((contact, idx) => (
              <div
                key={contact.id}
                className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-600">Contact {idx + 1}</span>
                  {contacts.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeContact(contact.id)}
                      className="min-h-[34px] px-2 rounded-lg text-xs font-medium text-red-600 hover:bg-red-50 flex items-center gap-1 cursor-pointer"
                      aria-label={`Remove contact ${idx + 1}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={contact.name}
                    onChange={(e) => updateContact(contact.id, "name", e.target.value)}
                    placeholder="Contact name"
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-red-600"
                  />
                  <input
                    type="tel"
                    value={contact.phone}
                    onChange={(e) => updateContact(contact.id, "phone", e.target.value)}
                    placeholder="+91 98201 00000"
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-red-600"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {errorMsg && <p className="text-xs font-semibold text-red-600">{errorMsg}</p>}

        <button
          type="submit"
          className="w-full min-h-[52px] rounded-2xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors active:scale-[0.98] cursor-pointer"
        >
          {savedFeedback ? (
            <>
              <Check className="w-4 h-4" />
              <span>Saved to device</span>
            </>
          ) : (
            <span>Save Emergency Profile</span>
          )}
        </button>
      </form>

      {/* Secondary column: Phase 2 Roadmap Hardware & Onboarding */}
      <div className="lg:col-span-5 space-y-4">
        <button
          type="button"
          onClick={onOpenPhase2}
          className="w-full text-left rounded-3xl bg-slate-900 text-white p-5 hover:bg-slate-800 transition-colors group cursor-pointer"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-red-400">Phase 2 · Coming soon</p>
              <h2 className="text-lg font-extrabold tracking-tight flex items-center gap-2">
                <Cpu className="w-5 h-5 text-red-400 shrink-0" />
                <span>Smart Helmet Sensor</span>
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed">
                ESP32 + IMU + Bluetooth pod with onboard GSM module so help is still called if your phone is destroyed in the crash.
              </p>
            </div>
            <ChevronRight className="w-5 h-5 text-slate-400 group-hover:translate-x-0.5 transition-transform shrink-0 mt-1" />
          </div>
          <div className="mt-4 overflow-hidden rounded-2xl border border-white/10 bg-slate-800 aspect-[16/9]">
            <img
              src="/src/assets/images/helmet_sensor_module_1797750361079.jpg"
              alt="Phase 2 helmet sensor pod concept"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        </button>

        <section className="rounded-3xl bg-white border border-slate-200 p-5 space-y-2.5">
          <h2 className="font-bold text-sm text-slate-900 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-slate-500" />
            <span>Demo Presentation</span>
          </h2>
          <p className="text-xs text-slate-500">
            Re-open the problem context intro cards for judges at the start of a pitch.
          </p>
          <button
            type="button"
            onClick={onReplayOnboarding}
            className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 font-semibold text-sm transition-colors cursor-pointer"
          >
            Replay Onboarding Cards
          </button>
        </section>
      </div>
    </div>
  );
}
