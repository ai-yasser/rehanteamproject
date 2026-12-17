# SafeGuard — FYP Handover, Free Deployment & Live Viva Demo Script

## 1. 100% Free-of-Cost Cloud Deployment Checklist

1. **Database — MongoDB Atlas (M0 Free Tier, \$0/mo forever)**:
   - Create an M0 cluster -> Network Access `0.0.0.0/0` -> Copy URI.
   - Seed Karachi data: `cd backend && npm run seed`.
2. **Evidence Photos — Cloudinary (Free Tier, 25 credits/mo)**:
   - Copy `Cloud Name`, `API Key`, and `API Secret` into Render env vars. *(If omitted, compressed Base64 fallback still works automatically.)*
3. **Backend Hub — Render (Free Web Service, \$0/mo)**:
   - Connect GitHub repo and deploy using the root `render.yaml` Blueprint.
   - Set `MONGO_URI`, `CORS_ORIGINS` (your Cloudflare Pages URL), and optional `CLOUDINARY_*` keys.
   - Render auto-generates `JWT_SECRET` and `ENCRYPTION_KEY`.
4. **Web Admin Console — Cloudflare Pages (\$0/mo forever)**:
   - Framework preset: `Vite` | Root directory: `admin-web` | Build command: `npm run build` | Output directory: `dist`
   - Environment variable: `VITE_API_URL=https://<your-render-app>.onrender.com`
5. **Android Mobile APK — Expo EAS Free / Local Gradle (\$0)**:
   - Set `EXPO_PUBLIC_API_URL=https://<your-render-app>.onrender.com`
   - Run `cd frontend && eas build -p android --profile preview` (or build locally with `/home/yasser/Android/Sdk`) and upload the `.apk` to GitHub Releases.

---

## 2. 5-Minute Live Viva Demonstration Script (For Rehan & Team)

> **Before entering the viva room (T-2 minutes)**: Open the Cloudflare Pages Web Admin URL and sign in (`admin@safeguard.pk` / `Admin@SafeGuard2026`). This wakes the Render Free backend so there is zero cold-start delay during the presentation.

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
