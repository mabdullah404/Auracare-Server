# AuraCare — Backend API Server

**AuraCare** is a Next-Gen Telehealth & Specialist Care Booking Platform REST API built with **Node.js**, **Express.js (v5)**, **MongoDB Atlas**, **SSLCommerz Sandbox**, **Google Gemini AI**, and **ImgBB**.

- **Live Client URL:** https://auracare-client.vercel.app
- **Live Backend API:** https://auracare-server.vercel.app
- **Architecture:** Modular Express Controllers, Routes, Middlewares, Services & Native MongoDB Driver

---

## Test Credentials (Seeded via `npm run seed`)

| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin** | `admin@auracare.com` | `Admin@1234` |
| **Specialist (Operator)** | `doctor@auracare.com` | `Doctor@1234` |
| **Patient (User)** | `patient@auracare.com` | `Patient@1234` |

---

## Key Features & The 4 Mandatory Technical Challenges

1. **Challenge 1 — MongoDB Aggregation Pipeline (`GET /api/analytics/operator` & `/api/analytics/admin`):**
   Uses `$match`, `$group`, `$project`, and `$sort` stages to compute total revenue, monthly appointment volume, average patient ratings, and platform-wide specialty performance.
2. **Challenge 2 — Slot Collision & Double-Booking Prevention (`POST /api/appointments`, `POST /api/slots`, `PATCH /api/slots/:id`):**
   Prevents overlapping doctor consultation slots (`409 Conflict`) and atomically blocks double-booking of any `Confirmed` doctor/date/timeSlot.
3. **Challenge 3 — Role-Based Token Middleware (`verifyToken` + `requireRole`):**
   Verifies BetterAuth MongoDB sessions and signed JWTs (`401 Unauthorized`), enforces suspended-account blocking, and guards routes by `ADMIN`, `OPERATOR`, and `USER` roles (`403 Forbidden`).
4. **Challenge 4 — Compound Query, Pagination & Filtering (`GET /api/specialists`):**
   Combines `search`, `department`, `location`, `minFee`, `maxFee`, `sort`, and server-side `.skip()` / `.limit()` pagination.
5. **SSLCommerz Sandbox Payment Workflow:**
   Full `/init`, `/success/:tranId`, `/fail/:tranId`, `/cancel/:tranId`, and `/ipn` handlers with atomic slot locking and local sandbox fallback when credentials are unset.
6. **AuraCare AI Health Assistant (`POST /api/ai/triage`):**
   Powered by `@google/genai` (Gemini API) with English & Bengali/Banglish symptom triage, clinical disclaimers, and dynamic MongoDB specialist recommendations.

---

## API Overview

| Prefix | Purpose | Auth |
| :--- | :--- | :--- |
| `GET /api/specialists` | Compound filtered, sorted, paginated specialists | Public |
| `GET /api/specialists/:id` | Specialist profile, upcoming slots & reviews | Public |
| `GET/POST/PATCH/DELETE /api/slots` | Specialist slot CRUD with collision guard | `OPERATOR` |
| `POST /api/appointments` | Book slot with double-booking guard | `USER` / `ADMIN` |
| `GET /api/appointments/my` | Patient appointments | Authenticated |
| `GET /api/appointments/operator` | Doctor patient queue | `OPERATOR` |
| `PATCH /api/appointments/:id/prescription` | Issue digital prescription | `OPERATOR` |
| `POST /api/payments/init` | Initialize SSLCommerz checkout | Authenticated |
| `GET /api/analytics/operator` | Operator MongoDB aggregation analytics | `OPERATOR` |
| `POST /api/ai/triage` | AI symptom triage + matched doctors | Public |
| `GET /api/departments` | Medical departments with specialist counts | Public |
| `/api/admin/*` | Users, doctor verification, bookings, transactions | `ADMIN` |

---

## Local Setup

```bash
cd server
npm install
cp .env.example .env
# Fill in MONGODB_URI and secrets in .env
npm run seed
npm run dev
```
