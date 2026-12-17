# SafeGuard — FYP Handover, Free Deployment & Live Viva Demo Script

## 1. Live Production URLs (Active Deployment)

- **Web Admin Operations Console (Cloudflare Pages)**: `https://rehanteamproject.pages.dev`
- **Backend API & Socket.IO Hub (Render)**: `https://rehanteamproject-api.onrender.com`
- **Database**: MongoDB Atlas M0 (`Cluster0`) — seeded with Karachi Safe Places, helplines, and demo accounts
- **Source & Releases (GitHub)**: `https://github.com/ai-yasser/rehanteamproject`
- **Android APK Build**:
  ```bash
  cd frontend
  npx eas-cli login
  npx eas-cli build -p android --profile preview
  ```

---

## 2. 5-Minute Live Viva Demonstration Script (For Rehan & Team)

> **Before entering the viva room (T-2 minutes)**: Open `https://rehanteamproject.pages.dev` and unlock with your Command Passcode (`Admin@SafeGuard2026` unless rotated in **Security & 2FA**). This wakes the Render Free backend (`https://rehanteamproject-api.onrender.com`) so there is zero cold-start delay during the presentation.

1. **Step 1 — Onboarding & Contacts (0:45)**:
   - Open the SafeGuard Android app (demo account `ayesha@safeguard.pk` / `SafeUser@2026`).
   - Show **Profile -> Trusted Emergency Contacts** and **One-Tap Helplines** (Police 15, Rescue 1122, Women Helpline 1094, Edhi 115).
2. **Step 2 — Real-Time SOS Dispatch & Live Map (1:30)**:
   - Place the Android screen beside the Web Admin Console (**Live Map & KPIs**).
   - Tap the **SOS** button on Android -> observe the 3-second accidental-tap protection -> SOS fires!
   - Point out the instant red banner and pulsing marker on the Admin Leaflet OpenStreetMap (`Socket.IO` `sos:new` event).
   - Show how the Admin clicks **Acknowledge** and **Mark Resolved** (or the user taps **I AM SAFE — CANCEL SOS**).
3. **Step 3 — Offline Resilience & SMS Fallback (0:45)**:
   - Turn on Airplane Mode / disable Wi-Fi on Android, tap **Offline SMS Alert** (or trigger SOS offline) -> show the `Queued` badge and pre-filled SMS composer containing the OpenStreetMap coordinate link. Re-enable internet and show auto-sync.
4. **Step 4 — Nearby Safe Places & Hazard Moderation (1:30)**:
   - Open **Safe Places** tab on Android -> show `$near` geospatial pins on OpenStreetMap.
   - Open **Hazards -> Report Hazard**, attach an image, submit -> switch to Admin Console **Incident Moderation**, verify & add a moderator note (`ReportUpdate`), and show it reflected in the app.
5. **Step 5 — Technical Q&A Readiness (0:30)**:
   - Reference `docs/QA_TEST_REPORT.md` and `BUILD_STATUS.md` if examiners ask about automated tests, encryption (`AES-256-GCM`), or database schema design.
