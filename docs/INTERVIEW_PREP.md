# SafeGuard — Employer Technical Interview Preparation Guide

Use this reference before technical interviews to explain **every architectural choice, trade-off, and problem solved** in SafeGuard with confidence.

---

## Q1: Walk me through the architecture of SafeGuard.
**Answer**: SafeGuard uses a **4-Tier Architecture**:
1. **Mobile Client (`frontend/`)**: React Native (Expo + TypeScript) Android app handling SOS triggers, GPS tracking, offline queuing, native SMS fallback, incident reporting, and community features.
2. **Web Admin Console (`admin-web/`)**: React + Vite + Tailwind + `react-leaflet` dashboard for real-time SOS tracking, hazard moderation, and user/content management.
3. **Backend Hub (`backend/`)**: Node.js + Express + Socket.IO REST and WebSocket server enforcing JWT auth, RBAC, Zod validation, and AES-256-GCM payload encryption.
4. **Database (`database/`)**: MongoDB Atlas with 15 collections, including `2dsphere` geospatial indexes on `NearbySafePlace`, `IncidentReport`, and `Location`.

---

## Q2: Why did you choose MongoDB over PostgreSQL for this app?
**Answer**: Two concrete reasons from the domain model:
1. **Nested Real-Time Telemetry**: An `SOSAlert` stores an append-only `locationStream` array of timestamped GPS breadcrumbs inside the alert document, which maps naturally to MongoDB documents for fast single-document reads on the dashboard.
2. **Built-In Geospatial Queries**: MongoDB's `GeoJSON Point` + `2dsphere` index lets us query nearest police stations and hospitals via `$near` out of the box, and MongoDB Atlas M0 provides a permanent 512 MB free tier (whereas Render's free PostgreSQL expires after 30 days).

---

## Q3: How did you handle offline scenarios during an SOS emergency?
**Answer**: In `frontend/src/screens/HomeScreen.tsx`, `offlineQueue.ts`, and `smsFallback.ts`:
- When `POST /api/sos/trigger` fails due to network loss, the app immediately saves the GPS fix + `offlineQueuedAt` timestamp into `AsyncStorage`.
- Simultaneously, it triggers `expo-sms` / `sms:` intent pre-filled with the user's name and clickable OpenStreetMap coordinate URL for trusted contacts.
- On reconnect or next app launch, `flushOfflineSOSQueue()` posts queued alerts with `triggerSource: 'offline_sync'` so the crisis is still logged on the server.

---

## Q4: How do you secure location data and prevent unauthorized admin access?
**Answer**:
- **Transport & Auth**: JWT Bearer tokens (`middleware/auth.js`) signed with `HS256` and verified on both HTTP routes and `Socket.IO` handshakes (`sosSocket.js`).
- **RBAC**: Public registration hardcodes `role: 'user'`; all `/api/admin/*` endpoints require `requireAdmin`.
- **Field-Level Encryption**: `backend/src/utils/crypto.js` encrypts sensitive location coordinates using **AES-256-GCM** (12-byte random IV + authentication tag) so tampering or plain-text leaks are prevented.
- **Input & Abuse Protection**: `zod` validation schemas, `helmet`, `express-rate-limit`, and `bcryptjs` (`select: false` on `passwordHash`).

---

## Q5: Why did you use Socket.IO on Render instead of hosting the backend on Vercel?
**Answer**: Vercel runs serverless functions that do not maintain persistent long-lived TCP/WebSocket connections required by `Socket.IO`. Hosting the Node.js hub on **Render's Free Web Service** supports stateful WebSockets natively. To handle Render's 15-minute idle sleep on the free tier, both the mobile app and Web Admin Console call `GET /api/health` on startup to wake the container cleanly.

---

## Q6: Why OpenStreetMap + Leaflet instead of Google Maps?
**Answer**: Google Maps SDK for Android requires a Google Cloud billing account (credit card) even for free usage tiers, and AOSP Android emulators without Google Play Services crash on Google Maps. Using **Leaflet + OpenStreetMap** (directly in `admin-web` and via `react-native-webview` in `frontend`) runs at **\$0 forever** with zero API keys and identical behavior across devices.

---

## Q7: What real bugs did you hit and fix while building SafeGuard?
*(Check `BUILD_STATUS.md` Section 3 for the exact list of real issues encountered and solved during this build — e.g., notebook-exported image-only PPTX parsing, TypeScript `import.meta.env` Vite typing, monorepo schema sharing without duplicating Mongoose models, etc.!)*
