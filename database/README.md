# SafeGuard Database Layer (MongoDB Atlas M0 Free Tier)

This folder contains the canonical **Mongoose schemas**, **geospatial (`2dsphere`) indexes**, **Entity-Relationship documentation**, and **idempotent seed scripts** derived from Slides 10, 18, and 21 of `SafeGuard_Technical_Architecture 2.pptx`.

## 1. Free-of-Cost Setup: MongoDB Atlas (M0 Sandbox)

1. Log in to [MongoDB Atlas](https://www.mongodb.com/atlas) (Free Forever, no credit card required).
2. Create a **Free (M0)** cluster (512 MB storage, 3-node replica set, 500 concurrent connections).
3. Under **Database Access**, create a database user with `readWriteAnyDatabase` (or `readWrite` on `safeguard`).
4. Under **Network Access**, add `0.0.0.0/0` (required for Render Free Web Services which use dynamic outbound IPs).
5. Click **Connect -> Drivers** and copy your connection string into `backend/.env`:
   ```env
   MONGO_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/safeguard?retryWrites=true&w=majority
   ```

## 2. Entity-Relationship Model (Slide 21 Coverage)

| Collection | Purpose | Key Indexes |
| :--- | :--- | :--- |
| `users` | Citizen users & Admins (RBAC) | `email` (unique) |
| `emergencycontacts` | Trusted contacts per user | `userId` |
| `locations` | Live/shared GPS points + AES-256-GCM encrypted payload | `userId`, `coordinates` (`2dsphere`), `shareToken` |
| `sosalerts` | Active & historical SOS dispatches with nested `locationStream` | `userId`, `status`, `alertTime` |
| `incidentreports` | Community hazard reports + evidence photo URL | `userId`, `status`, `coordinates` (`2dsphere`) |
| `reportupdates` | Admin moderation audit log per incident | `reportId` |
| `notifications` | In-app SOS/incident/system notifications | `userId`, `isRead` |
| `externalservices` | Regional emergency helplines (15, 1122, 1094, 115, etc.) | `category` |
| `safetytips` | Categorized safety & self-defense guides | `category` |
| `communitycategories` | Forum topic categories | `slug` (unique) |
| `communityposts` | Community safety discussions | `categoryId`, `userId` |
| `postlikes` | Idempotent post likes | `(postId, userId)` (unique) |
| `postcomments` | Forum discussion comments | `postId` |
| `nearbysafeplaces` | Verified police stations, hospitals, shelters | `coordinates` (`2dsphere`) |
| `appfeedbacks` | User ratings & feedback | `userId` |

## 3. Running the Seeder

From `backend/` (with `MONGO_URI` set in `backend/.env`):
```bash
npm run seed
```
