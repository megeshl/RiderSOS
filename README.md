# RiderSOS 🚨
**Intelligent Two-Wheeler Crash Detection & Emergency Response System**

> *"If a rider can't call for help, the phone does it for them."*

![Status](https://img.shields.io/badge/Status-Prototype-brightgreen)
![Platform](https://img.shields.io/badge/Platform-Android%20(Flutter)-blue)
![Backend](https://img.shields.io/badge/Backend-Firebase-orange)
![SDGs](https://img.shields.io/badge/UN%20SDGs-3%20%7C%209%20%7C%2011-red)

---

## 📌 Problem Statement
Two-wheeler riders are among the most vulnerable road users. When a crash happens—especially on isolated roads or late at night—victims often face life-threatening delays because:
- They are unconscious, severely injured, or unable to reach their phone to call for help.
- Family members remain unaware of the accident and its exact location.
- Emergency responders lose critical minutes locating the victim or routing them to a clinic that lacks trauma-care facilities.
- Poor mobile connectivity delays online SOS notifications.

Standard SOS applications assume the rider is conscious and able to press a button. **RiderSOS doesn't.**

---

## 💡 Our Solution
**RiderSOS** is an automated, smartphone-based emergency response ecosystem designed specifically for motorcycles and scooters. Instead of stopping at simple crash detection, it connects detection to a reliable, low-connectivity emergency workflow:

1. **Ride Mode Monitoring:** Uses built-in smartphone sensors (**Accelerometer**, **Gyroscope**, and **GPS**) with zero extra hardware required in Phase 1.
2. **Multi-Factor Crash Detection:** Combines sudden impact, abnormal orientation, and post-impact inactivity to avoid false alarms from potholes or speed breakers.
3. **20-Second Confirmation Window:** Gives the rider a clear countdown screen with **"I'm Safe"** and **"Cancel Alert"** buttons to dismiss accidental triggers.
4. **3-Tier Connectivity Fallback:**
   - **Internet Available:** Sends push/cloud alerts via Firebase.
   - **No Internet / Data Down:** Automatically falls back to **SMS** containing exact GPS coordinates and a Google Maps link.
   - **No Cellular Signal:** Queues the emergency event locally and retries transmission when coverage returns.
5. **Smart Trauma-Care Hospital Routing:** Prioritizes verified **trauma-capable hospitals** over merely choosing the geographically closest clinic.
6. **Authority Analytics Dashboard:** Logs anonymized crash events into heatmaps so traffic authorities can identify dangerous black-spots and track response times.

---

## ⚙️ System Architecture

```text
[ Rider's Smartphone: Accelerometer + Gyroscope + GPS ]
                          │
                          ▼
             [ Crash Detection Engine ]
       (Impact + Orientation + Inactivity)
                          │
                          ▼
          [ 20-Second Confirmation Screen ]
         ├── Rider taps "I'm Safe" → Alert Cancelled
         └── Countdown hits 00:00  → Auto-Escalate
                          │
                          ▼
             [ Emergency Response Engine ]
      ├── Family / Contacts (Push Alert / SMS Fallback)
      ├── Hospitals (Verified Trauma-Care Routing)
      └── Authorities (Hotspot & Response Analytics)
