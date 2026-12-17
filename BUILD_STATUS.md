# SafeGuard — Living Build Status, Problem Log & Engineering Knowledge Base

> **Purpose**: Tracks every milestone, architecture decision, real bug/problem encountered, root cause, fix, verification result, and employer interview talking point across the SafeGuard build lifecycle.

- **Project**: SafeGuard — Women's Safety Mobile Platform (Android + Web Admin + Node.js + MongoDB)
- **Origin**: `SafeGuard_Technical_Architecture 2.pptx` (22-slide FYP Architecture Deck — Metropolitan University Karachi, BSCS 8th Sem)
- **Lead Full-Stack Developer**: Yasser
- **Last Updated**: 2026-12-17

---

## 1. Completed Build Checklist

- [x] **Phase 0 — Architecture Analysis**: Extracted and inspected all 22 PNG slides from `SafeGuard_Technical_Architecture 2.pptx`.
- [x] **Phase 1 — Workspace Scaffolding**: Created `frontend/`, `backend/`, `database/`, `admin-web/`, `docs/`, `.gitignore`, `README.md`, `render.yaml`, and `BUILD_STATUS.md`.
- [x] **Phase 2 — Database Layer (`database/`)**: Single-source-of-truth Mongoose schema factory (`database/models/index.js`) with 15 collections (`User`, `RefreshToken`, `AdminConfig`, `EmergencyContact`, `Location`, `SOSAlert`, `IncidentReport`, `ReportUpdate`, `Notification`, `ExternalService`, `SafetyTip`, `CommunityCategory`, `CommunityPost`, `PostLike`, `PostComment`, `NearbySafePlace`, `AppFeedback`), `2dsphere` GeoJSON indexes, and idempotent Karachi/Pakistan seeders (`database/seeds/seedData.js`).
- [x] **Phase 3 — Backend Security & Hub (`backend/`)**: Express + Socket.IO + 15m Access JWT + rotating 7d Refresh Tokens (with reuse detection) + OTP password reset + single-passcode Admin login + free TOTP 2FA (`otplib` + `qrcode`) + 4-digit Safety & Silent Duress PIN + AES-256-GCM location encryption + `express-mongo-sanitize` + `helmet` + rate limiters + Cloudinary/Base64 fallback + 12 Jest/Supertest tests.
- [x] **Phase 4 — Web Admin Console (`admin-web/`)**: React + Vite + Tailwind + `leaflet`/`react-leaflet` live SOS map, single-passcode login (no hardcoded credentials), `Security & 2FA` QR setup tab, Web Audio SOS chime toggle, Hazard Categories breakdown, CSV export, incident moderation, and Cloudflare Pages `_redirects`.
- [x] **Phase 5 — Mobile App (`frontend/`)**: Expo SDK 52 (TypeScript) Android app with branded Shield app icon & splash screen (`frontend/assets/`), 3-slide `OnboardingScreen`, Sign In / Sign Up / Forgot Password OTP `AuthScreen` (`__DEV__`-gated demo helper), Biometric Unlock (`expo-local-authentication`), 60fps SOS sonar pulse + `expo-haptics`, 4-digit Safety & Duress PIN modal, `FlatList` + `React.memo` virtualization, `ErrorBoundary`, offline `AsyncStorage` SOS queue, and native `expo-sms` fallback.
- [x] **Phase 6 — FYP, Portfolio & PDF Defense Kit (`docs/`)**: `SRS_AND_ARCHITECTURE.md`, `QA_TEST_REPORT.md`, `FYP_DEMO_SCRIPT.md`, `PORTFOLIO_CASE_STUDY.md`, `INTERVIEW_PREP.md`, and print-ready 8-page `SafeGuard_FYP_Presentation_And_Defense_Guide.pdf` (20 Examiner Viva Q&As).
- [x] **Phase 7 — Automated & Live Verification**: Passed Jest (`12/12`), Vite production build (`1660` modules), Expo TypeScript & Hermes Android bundle export (`854` modules), Web Admin browser E2E check, and live `Pixel_8_API_34` Android emulator verification.

---

## 2. Key Architecture Decisions (And *Why* — For Interviews)

| Decision | Choice Made | Why Chosen Over Alternatives |
| :--- | :--- | :--- |
| **Database** | **MongoDB Atlas (M0 Free Tier)** + Mongoose | Stores nested `locationStream` arrays inside `SOSAlert` documents naturally and supports native `2dsphere` GeoJSON `$near` queries at \$0/month forever. |
| **Auth & Session Security** | **15m JWT + Rotating 7d Refresh Tokens + SecureStore + Biometrics** | Short-lived access tokens minimize exposure; SHA-256 hashed refresh tokens rotate on every use and revoke the entire family if replayed; Android Keystore (`expo-secure-store`) prevents plain-text token theft. |
| **Anti-Tamper SOS** | **4-Digit Safety PIN + Silent Duress PIN** | Prevents an assailant from cancelling an active SOS on the victim's phone; Duress PIN fakes cancellation visually while alerting Safety Command via `sos:duress`. |
| **Web Admin Security** | **Single Command Passcode + Optional Free TOTP 2FA** | Eliminates hardcoded passwords and unnecessary email clutter; `AdminConfig` bcrypt hash + 5-attempt 15-min lockout + Google Authenticator TOTP (`otplib`) cost \$0. |
| **Mobile Performance** | **`FlatList` + `React.memo` + `useNativeDriver: true`** | Prevents memory spikes and dropped frames on budget Android phones compared to `ScrollView + .map()`. |
| **Maps (Mobile & Web)** | **OpenStreetMap + Leaflet** | Zero Google Cloud billing card requirement and zero crashes on AOSP phones without Google Play Services. |
| **Offline Crisis Resilience** | **AsyncStorage Retry Queue + Native SMS (`expo-sms`)** | Satisfies Slide 8 flowchart ("Queue payload for retry/SMS fallback") at \$0 cost using the phone's cellular radio. |

---

## 3. Problems Encountered & How We Solved Them (Real Debugging Ledger)

### Problem 1: `SafeGuard_Technical_Architecture 2.pptx` Text Extraction Returned Empty Slides
- **Root Cause**: The deck was exported as 22 full-bleed PNG images inside `ppt/media/`.
- **Solution**: Resolved `ppt/slides/_rels/slide*.xml.rels`, extracted all 22 PNGs in order, and visually inspected every slide.

### Problem 2: `admin-web` TypeScript Error on `import.meta.env`
- **Root Cause**: Missing `/// <reference types="vite/client" />` in `admin-web/src/vite-env.d.ts`.
- **Solution**: Added `vite-env.d.ts`; build succeeded cleanly (`1660` modules).

### Problem 3: `npx expo export --platform android` Failed Missing `expo-asset`
- **Root Cause**: Expo SDK 52 Metro asset plugin requires `expo-asset` explicitly installed.
- **Solution**: Installed `expo-asset` and `expo-system-ui` via `npx expo install`.

### Problem 4: Emulator Expo Go Bundle Load Error (`Unable to resolve "expo-font"` & LAN IP)
- **Root Cause**: Emulator needed `--localhost` + `adb reverse tcp:8081 tcp:8081`, and `@expo/vector-icons` required `expo-font` installed.
- **Solution**: Installed `expo-font`, aligned `react-native@0.76.9` + `newArchEnabled: true`, configured `adb reverse`, and launched with `--localhost --clear`.

### Problem 5: Stale SOS Location Interval Tick Firing `400` After Cancellation
- **Root Cause**: An in-flight `getCurrentFix()` inside `setInterval` resolved after `handleCancelSOS()` updated React state.
- **Solution**: Added synchronous `activeSOSIdRef` cleared on cancellation and checked before/after `await getCurrentFix()`.

### Problem 6: Safe Places Map Empty When Emulator GPS Is Outside Karachi
- **Root Cause**: `$near` within `35km` returns `0` when an emulator's mock GPS defaults outside Karachi.
- **Solution**: Added automatic fallback in `MapScreen.tsx` to load all verified safe places when `$near` returns empty.

### Problem 7: `AuthContext.tsx` TypeScript Return Type & `mobile_audit.py` ErrorBoundary Check
- **Root Cause**: `refreshUser` returned `Promise<MobileUser | null>` instead of matching `Promise<void>`, and `App.tsx` lacked a React `ErrorBoundary`.
- **Solution**: Updated `AuthContextValue.refreshUser` signature and added `frontend/src/components/ErrorBoundary.tsx` wrapping `AppNavigator`.

### Problem 8: Local Gradle `./gradlew assembleDebug` Requires JDK (`javac`), Host Has JRE Only
- **Root Cause**: `/home/yasser/tools/jre17` is a JRE runtime without `javac`.
- **Solution**: Configured `frontend/eas.json` (`preview` profile -> `.apk`) for free cloud APK builds via Expo EAS CLI (`npx eas-cli login && npx eas-cli build -p android --profile preview`), or local Gradle once OpenJDK 17 (`javac`) is installed.

---

## 4. Verification Summary (Post-Final-Edit)

| Check | Command / Target | Outcome |
| :--- | :--- | :--- |
| Backend Jest + Supertest + Socket.IO | `cd backend && npm test` | **PASS** (`12/12` tests, `6.029 s`) |
| Web Admin Production Build | `cd admin-web && npm run build` | **PASS** (`1660` modules, `2.81 s`) |
| Mobile TypeScript & Android Bundle | `cd frontend && npm run typecheck && npx expo export --platform android` | **PASS** (`854` modules, `2.46 MB` `.hbc`) |
| Web Admin Browser E2E | `http://localhost:5173/` (Single Passcode + 2FA QR + Map) | **PASS** (`0` HTTP errors) |
| Live Android Emulator (`Pixel_8_API_34`) | Expo Go + Standalone Release `.apk` (`com.safeguard.womenssafety` -> live Render + Atlas `Cluster0`) | **PASS** (Onboarding, Auth, SOS Sonar, Helplines verified) |
| Presentation & Defense PDF | `docs/SafeGuard_FYP_Presentation_And_Defense_Guide.pdf` | **PASS** (8 pages, `233 KB`) |
| Comprehensive 80-Page FYP Monograph | `docs/SafeGuard_FYP_Comprehensive_Monograph_Book.pdf` | **PASS** (80 pages A4, `3.9 MB`, solo attribution verified) |

---

## 5. Live Production Deployments (`rehanteamproject`) & APK Handover

| Service | Live URL / Resource | Status |
| :--- | :--- | :--- |
| **GitHub Repository** | `https://github.com/ai-yasser/rehanteamproject` | **Live** (`main` branch) |
| **MongoDB Atlas M0** | `Cluster0` (`AWS / ap-south-1`, `0.0.0.0/0` enabled) | **Live & Seeded** (8 Safe Places, 6 Helplines, 5 Tips, Demo & Admin accounts) |
| **Backend + Socket.IO (Render)** | `https://rehanteamproject-api.onrender.com` ([Health](https://rehanteamproject-api.onrender.com/api/health)) | **Live** (verified `/api/health`, admin login, analytics, `$near`) |
| **Web Admin Console (Cloudflare Pages)** | `https://rehanteamproject.pages.dev` | **Live** (`HTTP/2 200` on Cloudflare CDN) |
| **Cloudinary Media Storage** | Configured on Render (`CLOUDINARY_*` env vars) | **Active** |
| **Expo EAS Android Build** | [Build `be1b332f-7dad-49b1-81ac-9620982c307d`](https://expo.dev/accounts/muhammadyass3rs-expo/projects/rehanteamproject/builds/be1b332f-7dad-49b1-81ac-9620982c307d) | **FINISHED** (Signed standalone `.apk`) |
| **GitHub Release `v1.0.0` (Handover)** | `https://github.com/ai-yasser/rehanteamproject/releases/tag/v1.0.0` | **Published** (`.apk` + Defense `.pdf` + 80-page Monograph `.pdf`) |

### Handover Artifacts
- **Standalone Android APK (`73.6 MB`)**: [Download `SafeGuard-rehanteamproject-v1.0.0.apk`](https://github.com/ai-yasser/rehanteamproject/releases/download/v1.0.0/SafeGuard-rehanteamproject-v1.0.0.apk) (also saved locally at `SafeGuard-rehanteamproject-v1.0.0.apk`, gitignored)
- **FYP Presentation & Viva Defense Guide (`8 pages`)**: [Download `SafeGuard_FYP_Presentation_And_Defense_Guide.pdf`](https://github.com/ai-yasser/rehanteamproject/releases/download/v1.0.0/SafeGuard_FYP_Presentation_And_Defense_Guide.pdf) (`docs/SafeGuard_FYP_Presentation_And_Defense_Guide.pdf`)
- **80-Page FYP Comprehensive Monograph Book (`80 pages`)**: [Download `SafeGuard_FYP_Comprehensive_Monograph_Book.pdf`](https://github.com/ai-yasser/rehanteamproject/releases/download/v1.0.0/SafeGuard_FYP_Comprehensive_Monograph_Book.pdf) (`docs/SafeGuard_FYP_Comprehensive_Monograph_Book.pdf`)
