# SPEC-1-Salon-Service-Booking

## Background

Booking salon/spa/grooming services is often time‑consuming: users must call providers, check availability, and manually schedule. A cross‑platform PWA can centralize discovery, real‑time slot visibility, and frictionless booking—reducing no‑shows and improving provider utilization. Salons self‑register but go through admin approval to ensure quality.
Project name can be StyleScheduler.

## Requirements

### Must Have

- PWA (mobile/desktop/tablet) with offline basics (installable, caching of shell).
- Location-based discovery: current or preferred location, radius filter.
- List of services per provider with durations and capacity.
- Real‑time slot availability; support **multiple bookings per slot**.
- Book/reschedule/cancel with user account.
- Salon self‑registration; admin review & approval workflow.
- Staff management and availability (both fixed working hours & manual overrides).
- Notifications: email + web push for confirmations/reminders.
- Authentication: email/phone OTP + social (Google/Apple) via JWT.

### Should Have

- Filters (category, price, duration, rating), favorites, photos.
- Reviews/ratings (post‑visit).
- Multi‑staff schedules; per‑service capacity.
- Basic analytics dashboards (utilization, no‑show rate, top services).
- Calendar exports (ICS) to personal calendars.

### Could Have

- Waitlist/autofill for cancellations.
- Coupons/loyalty (no payments processed in‑app).
- Multi‑language, accessibility AA.

### Won’t Have (MVP)

- Online payments, marketplace payouts.
- Enterprise chain/warehouse features.
- AI recommendations.

## Method

### Reference Apps & Differentiators (brief)

- **Fresha**, **Urban Company**: marketplace discovery + booking. We differentiate with **PWA‑first**, light ops, and **dual scheduling model** (fixed hours + manual overrides) and **group capacity per slot**.

### System Architecture (PWA‑first)

- **Frontend (PWA)**: Next.js (React), TypeScript, Workbox service worker, Tailwind, shadcn/ui. State: React Query (server cache), Zustand (UI state). Maps: MapLibre/Leaflet. Push: Firebase Cloud Messaging (FCM).
- **Backend**: NestJS (Node 20, TypeScript). REST (OpenAPI) + WebSocket/SSE for live slot updates.
- **Database**: PostgreSQL 15 + **PostGIS** for geo queries.
- **Cache/Queue**: Redis for rate limiting, session blacklist, job queues (BullMQ) for notifications.
- **Search**: Postgres full‑text (initially) over provider/service names.
- **Infra**: Docker, k8s (or ECS), Nginx/CloudFront, CDN for images. Observability: OpenTelemetry + Prometheus/Grafana.
- **Auth**: JWT (access/refresh), OTP via email/SMS provider.

### Data Model (v1)

**users**

- id (uuid PK)
- name, email, phone (unique), role: enum('customer','salon_admin','super_admin')
- created_at, updated_at

**salons**

- id (uuid PK), owner_user_id (fk users)
- name, description, phone, email
- address_text, geo GEOGRAPHY(Point,4326)
- status: enum('pending','approved','rejected')
- open_hours JSONB (weekly template, e.g., ISO weekday → [{start,end}])
- created_at, updated_at

**staff**

- id (uuid PK), salon_id (fk)
- name, bio, specialties text[], active boolean

**services**

- id (uuid PK), salon_id (fk)
- name, category enum('hair','spa','massage','grooming','other')
- duration_minutes int, price_cents int NULL (display only)
- **capacity_per_slot int** (>=1, for group bookings)
- requires_staff boolean (default true)
- active boolean

**service_staff_map** (many‑to‑many when specialization matters)

- service_id fk, staff_id fk, PRIMARY KEY(service_id, staff_id)

**manual_availability** (overrides/blocks for staff or salon)

- id uuid PK, salon_id fk, staff_id fk NULL
- start_ts timestamptz, end_ts timestamptz
- type enum('available','block')
- reason text NULL

**bookings**

- id uuid PK, user_id fk, salon_id fk, service_id fk, staff_id fk NULL
- slot_start timestamptz, slot_end timestamptz
- status enum('booked','canceled','completed','no_show')
- party_size int default 1
- created_at, updated_at

**booking_locks** (transient, for race control)

- slot_key text PK (hash of salon+service+staff+start)
- expires_at timestamptz

**reviews** (post‑visit)

- id uuid PK, booking_id fk, rating int check 1..5, comment text

**admin_audit**

- id uuid PK, salon_id fk, action enum('approve','reject'), by_user fk, notes text, created_at

> Indexing: GIST on salons.geo; BTREE on bookings(salon_id, service_id, staff_id, slot_start); partial indexes on status='booked'.

### Availability & Slot Generation

We support **two scheduling inputs**:

1. **Fixed Working Hours**: salon sets weekly template (`open_hours`) and each service has `duration_minutes` & `capacity_per_slot`.
2. **Manual Overrides**: staff or salon adds `manual_availability` rows as **available** (extra hours/pop‑ups) or **block** (vacations, breaks, maintenance).

**Slot generation (per service, optional staff filter)**

1. Compute base intervals from `open_hours` within the requested date window.
2. Apply overrides: subtract `block`, union `available` beyond base hours.
3. For each available interval, generate slots using service `duration_minutes` and step (e.g., 15‑min granularity).
4. For each slot, compute **remaining capacity**:
   `remaining = capacity_per_slot - Σ(party_size of bookings where status in ('booked') and overlapping same slot_key)`
5. Return slots with `remaining > 0`.

**Slot Key**: `sha1(salon_id|service_id|staff_id|null|slot_start_iso)` ensures atomicity.

### Concurrency & Overbooking Control

- **Pessimistic try‑lock** on `booking_locks` during place‑booking API (upsert with short TTL ~10s).
- Transaction: verify `remaining >= requested_party_size`; insert booking; commit; delete lock.
- WebSocket broadcast: affected slot_key remaining capacity.

### Search & Discovery

- `GET /salons?lat=..&lng=..&radius_km=..&q=..` with PostGIS `ST_DWithin` and ranking by distance + rating + activity.
- Categories & filters via query params; pagination cursor‑based.

### PWA UX (Key Screens)

- Home/Discover (map + list), Provider Profile (services, staff, ratings), Slot Picker, Booking Review, My Bookings, Provider Dashboard (services, staff, calendar), Admin Console (approvals/audits).

### API Surface (selected)

- `POST /auth/otp/request`, `POST /auth/otp/verify` → JWT
- `POST /salons` (self‑register → pending), `GET /salons/:id`
- `POST /salons/:id/approve` (admin)
- `POST /services`, `PATCH /services/:id`
- `GET /availability` (params: salon_id, service_id, staff_id?, date_from, date_to) → slots [{start,end,remaining}]
- `POST /bookings` (body: service_id, salon_id, staff_id?, start, party_size)
- `PATCH /bookings/:id {status}` (reschedule/cancel)

### Sequence: Place Booking (group capacity)

```plantuml
@startuml
actor User as U
participant PWA
participant API
database PG as "PostgreSQL"
U -> PWA: Select service, slot, party_size
PWA -> API: POST /bookings
API -> PG: INSERT booking_locks(slot_key, ttl)
PG --> API: ok (or conflict)
API -> PG: BEGIN; SELECT remaining_capacity FOR UPDATE
API -> PG: INSERT INTO bookings(..., party_size)
API -> PG: COMMIT; DELETE FROM booking_locks
API -> PWA: 200 Created (booking id)
API -> PWA: ws broadcast remaining capacity
@enduml
```

### Validation & Approval Workflow

- New salon → `status=pending`. Admin UI shows profile, sample photos, services.
- Admin actions write `admin_audit`. On **approve**, salon becomes visible in discovery; on **reject**, keep hidden with notes.

### Security & Privacy

- JWT with short‑lived access + refresh rotation.
- Row‑level authorization (salon admins only to their resources).
- Rate limiting on booking & OTP.
- PII minimization; logs without PII; GDPR delete/export endpoints.

### Edge Cases

- Partial capacity left (e.g., capacity 4, remaining 1) — UI shows “1 left”.
- Overlapping services per staff: enforce no overlap when `requires_staff=true`.
- No‑shows: mark after end time; can drive waitlist metrics.

## Implementation

### Tech Choices (confirmed)

- **Frontend**: React + TypeScript (Vite) PWA, Tailwind + shadcn/ui, React Query, Zustand.
- **Maps**: Google Maps JS SDK + Places (paid after free quota). Config flag to switch to MapLibre/OSM.
- **Backend**: NestJS (Node 20), REST + WebSocket, Prisma ORM.
- **DB**: PostgreSQL + PostGIS (Managed Postgres on Vercel/Neon). Redis (Upstash) for locks/queues.
- **Notifications**: FCM (web push) + Email (SendGrid/SES).
- **Hosting**: Frontend on Vercel; Backend on Vercel Serverless Functions or a micro VM (Railway/Fly) if long‑lived WS is needed.

### Repos & Packages

- `app/` (React PWA) – Vite, Workbox, `@tanstack/react-query`, `firebase`, `@googlemaps/js-api-loader`.
- `api/` (NestJS) – `@nestjs/*`, `prisma`, `class-validator`, `bullmq`, `ioredis`.
- `infra/` – IaC (Terraform) for Postgres, Redis, DNS, secrets.

### Environment & Secrets

- `GOOGLE_MAPS_API_KEY`, `FIREBASE_*`, `DATABASE_URL`, `REDIS_URL`, `SENDGRID_API_KEY`, `JWT_SECRET`, `VAPID_PUBLIC/PRIVATE_KEY`.

### Data & Migrations (Prisma model sketch)

```prisma
model User { id String @id @default(uuid()) email String? @unique phone String? @unique name String? role Role @default(customer) createdAt DateTime @default(now()) updatedAt DateTime @updatedAt }
model Salon { id String @id @default(uuid()) ownerId String @map("owner_user_id") owner User @relation(fields:[ownerId], references:[id]) name String description String? phone String? email String? addressText String geo Unsupported("geography(Point,4326)") status SalonStatus @default(pending) openHours Json createdAt DateTime @default(now()) updatedAt DateTime @updatedAt }
model Staff { id String @id @default(uuid()) salonId String salon Salon @relation(fields:[salonId], references:[id]) name String bio String? specialties String[] active Boolean @default(true) }
model Service { id String @id @default(uuid()) salonId String salon Salon @relation(fields:[salonId], references:[id]) name String category ServiceCategory durationMinutes Int priceCents Int? capacityPerSlot Int @default(1) requiresStaff Boolean @default(true) active Boolean @default(true) }
model ServiceStaff { serviceId String staffId String service Service @relation(fields:[serviceId], references:[id]) staff Staff @relation(fields:[staffId], references:[id]) @@id([serviceId, staffId]) }
model ManualAvailability { id String @id @default(uuid()) salonId String staffId String? salon Salon @relation(fields:[salonId], references:[id]) staff Staff? @relation(fields:[staffId], references:[id]) startTs DateTime endTs DateTime type AvailabilityType reason String? }
model Booking { id String @id @default(uuid()) userId String salonId String serviceId String staffId String? user User @relation(fields:[userId], references:[id]) salon Salon @relation(fields:[salonId], references:[id]) service Service @relation(fields:[serviceId], references:[id]) staff Staff? @relation(fields:[staffId], references:[id]) slotStart DateTime slotEnd DateTime status BookingStatus @default(booked) partySize Int @default(1) createdAt DateTime @default(now()) updatedAt DateTime @updatedAt }
model Review { id String @id @default(uuid()) bookingId String booking Booking @relation(fields:[bookingId], references:[id]) rating Int comment String? createdAt DateTime @default(now()) }
model AdminAudit { id String @id @default(uuid()) salonId String salon Salon @relation(fields:[salonId], references:[id]) action AdminAction notes String? byUserId String createdAt DateTime @default(now()) }
model BookingLock { slotKey String @id expiresAt DateTime }
```

### Core Backend Endpoints (OpenAPI‑style)

- `POST /auth/otp/request` { phone|email }
- `POST /auth/otp/verify` → { accessToken, refreshToken }
- `POST /salons` (auth: salon_admin) → pending salon
- `GET /salons/:id` (public)
- `POST /salons/:id/approve` (super_admin)
- `POST /services` | `PATCH /services/:id`
- `GET /availability?salonId&serviceId&staffId?&from&to&step=15m` → [{start,end,remaining}]
- `POST /bookings` { serviceId, salonId, staffId?, start, partySize } → { bookingId }
- `PATCH /bookings/:id` { action: cancel|reschedule, start? }
- `GET /me/bookings` | `GET /salon/:id/bookings` (role‑guarded)

### Availability Algorithm (implementation notes)

- Generate base windows from `openHours` for the date range.
- Apply `manual_availability` (union available, minus blocks).
- Slot step = min(15m, gcd of service durations for salon) to keep grid aligned.
- Compute `remaining = capacityPerSlot − sum(partySize of booked overlaps)`; only emit if `remaining > 0`.
- Atomicity: `booking_locks` + SQL transaction (SELECT ... FOR UPDATE on slot aggregate).

### Push & Email

- **FCM**: web push subscription stored per user (`push_subscriptions` table optional). Topics: booking‑{salonId} and user‑{userId}.
- **Email**: SendGrid templates – booking confirmation, reminder T‑24h/T‑2h, salon approval.

### PWA Details

- Workbox: precache shell, runtime cache for images/maps (stale‑while‑revalidate), offline fallback for My Bookings.
- Manifest: icons, `display: standalone`, theme color, shortcuts ("Nearby", "My Bookings").

### Frontend UX Flows

1. **Discover**: permissioned geolocate → list + map → filters.
2. **Provider Profile**: services, staff, reviews → choose service → slot picker (shows remaining capacity).
3. **Booking**: select party size (1..capacityPerSlot), confirm → push/email.
4. **Provider Dashboard**: calendar (day/week), service/staff CRUD, overrides.
5. **Admin Console**: review new salons → approve/reject with notes.

### Deployment

- **DB**: Vercel Postgres/Neon + PostGIS; run migrations via Prisma in CI.
- **API**: Deploy to Vercel Functions (SSE) or to Railway/Fly for sticky WebSockets; attach custom domain.
- **App**: Deploy React PWA to Vercel; set headers for service worker & caching.
- **Observability**: OpenTelemetry SDK → OTLP → Grafana Cloud; alerts on error rates, booking failures.

## Milestones

**M0 – Project Kickoff (1 week)**

- Repos scaffolded, CI/CD (lint/test/build), env secrets configured.

**M1 – Auth & Profiles (2 weeks)**

- OTP login, roles, basic user profile.
- Salon self‑registration (pending state), admin approval UI.
- ✅ Acceptance: a pending salon can be created and approved; JWT works.

**M2 – Services, Staff & Scheduling (3 weeks)**

- Service & staff CRUD, open hours UI, manual availability.
- Availability API with capacity logic.
- ✅ Acceptance: slot list reflects fixed hours + overrides.

**M3 – Booking MVP (2 weeks)**

- Create/cancel/reschedule with locking; My Bookings.
- Push + email notifications.
- ✅ Acceptance: two concurrent users cannot overbook; party size enforced.

**M4 – Discovery & Maps (1.5 weeks)**

- Nearby search (PostGIS), map & autocomplete, filters.
- ✅ Acceptance: salons ranked by distance; map pins clickable.

**M5 – Reviews & Polish (1 week)**

- Post‑visit reviews, provider rating avg.
- PWA installability, offline basics.

**M6 – Analytics & Go‑Live (1 week)**

- Dashboards (utilization, top services), error monitoring, SLOs.
- Load & security checks, production cutover.

_Total: ~10.5–11.5 weeks for MVP with a small team (FE, BE, Full‑stack, QA/PM)._

## Gathering Results

### KPIs

- **Supply**: # approved salons, active services per salon, staff utilization %.
- **Demand**: WAU/MAU, search→booking conversion %, avg bookings/user/month.
- **Reliability**: booking failure rate < 0.5%, P90 availability API < 300ms.
- **Quality**: avg rating ≥ 4.3, no‑show rate ≤ 8%.

### Experiments & Instrumentation

- Funnel events: discover → profile → slot → confirm.
- A/B: default radius (3km vs 5km), slot step (15 vs 10 min).
- Monitor overbooking incidents via audit table and alerts.

### Operational Playbooks

- Incident runbook for Redis/DB outages (degrade: read‑only availability listing).
- Data privacy: export/delete user data flows.
- Salon quality checks: periodic re‑validation tasks.
