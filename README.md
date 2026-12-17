# SafeGuard — Women's Safety Mobile Platform

A full-stack personal safety ecosystem built on a **4-Tier Architecture** (React Native / Expo Android Mobile App, React + Leaflet Web Admin Console, Node.js + Express + Socket.IO Backend Hub, and MongoDB Atlas Database), engineered from `SafeGuard_Technical_Architecture 2.pptx`.

## Live Deployments (`rehanteamproject`)

- **Web Admin Console (Cloudflare Pages)**: `https://rehanteamproject.pages.dev`
- **Backend API & Socket.IO Hub (Render)**: `https://rehanteamproject-api.onrender.com` ([Health](https://rehanteamproject-api.onrender.com/api/health))
- **Repository**: `https://github.com/ai-yasser/rehanteamproject`

## Repository Structure

```
SafeGuard Mobile App/
├── frontend/       # React Native (Expo + TypeScript) Android Mobile App
├── admin-web/      # React + Vite + Tailwind + Leaflet Web Admin Console
├── backend/        # Node.js + Express + Socket.IO + Mongoose API Hub
├── database/       # MongoDB schemas, 2dsphere indexes, ER docs, & Karachi seeders
├── docs/           # SRS, QA Test Report, FYP Demo Script, Portfolio & Interview Prep
└── BUILD_STATUS.md # Living engineering journal, issue log, & interview reference
```

## Core Capabilities

1. **One-Touch SOS Emergency Pipeline**: Immediate crisis dispatch to trusted contacts & Web Admin Console via REST + Socket.IO, with **offline AsyncStorage retry queue** and **native Android SMS fallback**.
2. **Encrypted Live Location Sharing**: Foreground/background GPS polling protected by **AES-256-GCM** payload encryption (`backend/src/utils/crypto.js`) and real-time coordinate streaming.
3. **Hazard Incident Reporting & Moderation**: Photo evidence upload (Cloudinary Free Tier with compressed Base64 fallback), GPS pinning, and Admin `ReportUpdate` review workflow.
4. **Nearby Safe Places & Helplines**: MongoDB `$near` (`2dsphere`) geospatial queries for Karachi police stations, hospitals, and shelters, plus one-tap emergency dialing (15, 1122, 1094, 115).
5. **Community Forum & Safety Tips**: Categorized safety resources, community posts, likes, comments, and safety notifications.

## Quick Start (Local Development)

1. **Database & Backend**:
   ```bash
   cd backend
   cp .env.example .env   # Add MongoDB Atlas URI (or run tests with mongodb-memory-server)
   npm install
   npm run seed           # Seeds Karachi safe places, helplines, tips, demo user & admin
   npm run dev
   ```
2. **Web Admin Console**:
   ```bash
   cd admin-web
   cp .env.example .env
   npm install
   npm run dev
   ```
3. **Android Mobile App**:
   ```bash
   cd frontend
   cp .env.example .env
   npm install
   npx expo start --android
   ```

See [BUILD_STATUS.md](./BUILD_STATUS.md) for current build progress, troubleshooting history, and deployment status, and [docs/](./docs/) for FYP handover and portfolio documentation.
