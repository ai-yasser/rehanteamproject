# SafeGuard — Software Requirements Specification & 4-Tier Architecture

- **Institution**: Metropolitan University Karachi — BSCS (8th Semester, Batch 1st)
- **Project**: SafeGuard: Women's Safety Mobile Platform
- **Team (Per Presentation Deck)**: Muhammad Taha, Muhammad Rehan Shahid (QA Lead), Syed Waqar Shakir (Docs Lead)
- **Faculty Supervisor**: Sir Iftikhar-ud-...
- **Lead Full-Stack Developer**: Yasser

---

## 1. Strategic Pillars & Functional Modules

1. **Module 1 — SOS Emergency Pipeline** (`backend/src/routes/sos.routes.js`, `frontend/src/screens/HomeScreen.tsx`):
   - One-touch / 3-second cancelable SOS trigger (`POST /api/sos/trigger`)
   - Dispatches active GPS payload to trusted contacts and Web Admin Console via `Socket.IO` (`sos:new`)
   - Continuous 10-second live location stream (`POST /api/sos/:id/location`) appended to `SOSAlert.locationStream`
   - Offline resilience via `AsyncStorage` retry queue (`frontend/src/services/offlineQueue.ts`) and native cellular SMS fallback (`frontend/src/services/smsFallback.ts`)
2. **Module 2 — Automated Location Sharing & Safe Places** (`backend/src/routes/location.routes.js`, `frontend/src/screens/MapScreen.tsx`):
   - Generates time-bounded shareable OpenStreetMap links (`POST /api/locations/share`, `GET /api/locations/live/:shareToken`)
   - Geospatial `$near` discovery of verified police stations, hospitals, shelters, and campus security desks (`GET /api/locations/nearby-safe-places`)
3. **Module 3 — Hazard Incident Reporting & Community Support** (`backend/src/routes/incidents.routes.js`, `backend/src/routes/community.routes.js`):
   - Hazard logging with GPS coordinates and photo evidence (Cloudinary Free Tier + compressed Base64 fallback)
   - Admin moderation workflow (`PATCH /api/admin/incidents/:id/review`) producing immutable `ReportUpdate` audit entries
   - Categorized Safety Tips, Community Forum (posts, likes, comments), Notifications, Feedback, and Profile/Account security.

---

## 2. Non-Functional Requirements Implementation

| Requirement (Slide 6) | Engineering Implementation |
| :--- | :--- |
| **End-to-End Location Privacy** | HTTPS/WSS in transit + **AES-256-GCM** authenticated field encryption (`backend/src/utils/crypto.js`) stored in `Location.encryptedPayload` and `SOSAlert.locationStream[].encryptedPayload`. |
| **Restricted Credential Pathways** | `bcryptjs` password hashing (`select: false` on `passwordHash`), 7-day JWT Bearer tokens (`middleware/auth.js`), strict `requireAdmin` RBAC, and `express-rate-limit` + `helmet`. |
| **High-Velocity Sub-Second Routing** | Persistent `Socket.IO` rooms (`admin-room` and `user:<id>`) eliminate polling latency during active crises. |
| **Offline & Battery Reliability** | Foreground/balanced GPS polling + `AsyncStorage` crisis queue + native Android `expo-sms` fallback when data connectivity is absent. |
