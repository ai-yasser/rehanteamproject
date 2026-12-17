# Portfolio Case Study: SafeGuard — Women's Safety Mobile Platform

- **Role**: Lead Full-Stack Developer
- **Stack**: React Native (Expo, TypeScript), React + Vite + Tailwind + Leaflet, Node.js + Express + Socket.IO, MongoDB Atlas (`2dsphere` GeoJSON), AES-256-GCM, Render, Cloudflare Pages, Cloudinary
- **Target Platforms**: Android Mobile App + Real-Time Web Operations Console
- **Live Admin Console**: `https://rehanteamproject.pages.dev`
- **Live API Health**: `https://rehanteamproject-api.onrender.com/api/health`
- **Repository**: `https://github.com/ai-yasser/rehanteamproject`

---

## Executive Summary

I architected and built **SafeGuard**, a 4-tier personal safety platform designed for high-stakes emergency response in low-connectivity urban environments. Starting from a 22-slide technical specification (`SafeGuard_Technical_Architecture 2.pptx`), I delivered a complete end-to-end system comprising a cross-platform Android mobile app, a real-time Web Admin Console with live Leaflet telemetry mapping, a Node.js + Socket.IO central hub, and a geospatial MongoDB data layer — engineered to deploy at **\$0/month** on free-tier cloud infrastructure.

---

## Engineering Challenges Solved

### 1. Sub-Second Crisis Telemetry Without Polling
- **Problem**: During an active SOS emergency, HTTP polling wastes mobile battery and introduces multi-second delays on responder dashboards.
- **Solution**: Implemented JWT-authenticated `Socket.IO` rooms (`admin-room` and `user:<id>`). Triggering an SOS emits `sos:new` immediately to the Command Console, while the mobile client streams encrypted GPS breadcrumbs (`POST /api/sos/:id/location` -> `sos:location`) to draw live movement trails on a `react-leaflet` OpenStreetMap map.

### 2. Offline Crisis Resilience (Zero-Signal Fallback)
- **Problem**: Emergencies frequently occur in basements, elevators, or cellular dead zones where REST calls fail.
- **Solution**: Built a persistent `AsyncStorage` retry queue (`offlineQueue.ts`) paired with native Android SMS dispatch (`smsFallback.ts`). When offline, the app queues the SOS payload with `offlineQueuedAt` metadata, opens a pre-populated SMS containing exact OpenStreetMap coordinates, and automatically syncs the payload to MongoDB once data connectivity returns.

### 3. Location Stream Privacy & Role-Based Security
- **Problem**: Continuous GPS histories are highly sensitive PII.
- **Solution**: Protected sensitive location payloads with **AES-256-GCM** authenticated encryption (`crypto.js`), enforced `bcryptjs` password hashing, `helmet` security headers, rate limiting, Zod schema validation, and strict JWT RBAC separating citizen users from moderation admins.

### 4. Zero-Cost Geospatial Discovery & Mapping
- **Problem**: Google Maps SDK requires a billing-enabled Google Cloud account, blocking \$0 student and portfolio deployments.
- **Solution**: Combined **OpenStreetMap + Leaflet** (on both React Web Admin and Android WebView) with MongoDB **`2dsphere` GeoJSON indexes** (`$near` queries) to locate nearby police stations, hospitals, and shelters with zero API fees.

---

## Architecture & Deliverables

- `frontend/`: Expo React Native Android app (17 user workflows, offline queue, SMS fallback, Leaflet map)
- `admin-web/`: React + TypeScript + Tailwind + `react-leaflet` Operations Console
- `backend/`: Node.js + Express + Socket.IO + Mongoose API with automated Jest/Supertest integration suite
- `database/`: 15-collection Mongoose schema factory & idempotent Karachi/Pakistan seeder
