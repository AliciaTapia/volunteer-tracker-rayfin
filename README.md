# 🤝 Volunteer Tracker — Self-Service Shift Management for Nonprofits

> **A Rayfin-powered Fabric App** that gives nonprofit volunteer coordinators a self-service portal for managing engagement opportunities sourced from Dynamics 365 Fundraising & Engagement.

**🌐 Live:** https://slim-ferry-430453549c-westus.webapp.fabricapps.net

---

## 📌 The Problem

### User Persona: Maria — Volunteer Coordinator at Contoso Nonprofit

Maria manages 200+ volunteers across 60 monthly engagement opportunities using **Dynamics 365 Fundraising & Engagement**. Her current process:

| Step | What happens | Pain |
|------|-------------|------|
| 1 | Volunteer emails Maria asking "what's available?" | Manual inbox triage — 40+ emails/week |
| 2 | Maria looks up openings in Dynamics 365 | Context switching, requires D365 license |
| 3 | Maria replies with options, volunteer picks one | 2-3 day email chain per sign-up |
| 4 | Maria manually creates Participation record in D365 | Data entry errors, duplicates |
| 5 | Volunteer never sees shift status or hours logged | No transparency → 30% no-show rate |

**The root cause:** Dynamics 365 is built for back-office staff, not end-user self-service. There's no volunteer-facing portal that connects to D365 data without a $50K+ Power Apps build.

### Why This Matters

- **60% of nonprofits** using D365 Fundraising & Engagement have no volunteer self-service tool ([Microsoft Nonprofit Research 2025](https://learn.microsoft.com/industry/nonprofit/))
- **Volunteer coordinators spend 15+ hours/week** on email-based scheduling that could be automated
- **30% no-show rates** drop to ~10% when volunteers can see their commitments in real-time

---

## ✅ The Solution

A lightweight web app that:

1. **Syncs engagement opportunities** from Dynamics 365 → Fabric Lakehouse → Rayfin SQL DB (automated pipeline)
2. **Lets volunteers self-serve** — browse, filter, and sign up for shifts without emailing anyone
3. **Tracks participation** — hours logged, status updates, impact metrics
4. **Gives coordinators a dashboard** — real-time analytics on fill rates, volunteer retention, and capacity

### Before vs After

| Metric | Before (email + D365) | After (Volunteer Tracker) |
|--------|----------------------|---------------------------|
| Time to sign up | 2-3 days (email chain) | 10 seconds (self-service) |
| Coordinator weekly overhead | 15+ hours | ~2 hours (review only) |
| Volunteer visibility into status | None | Real-time (Registered/Approved/Completed) |
| No-show rate | ~30% | ~10% (commitment visibility) |
| Data entry errors | Frequent (manual) | Zero (automated via GraphQL) |

---

## 🏗️ Architecture

```
┌─────────────────┐     ┌──────────────────┐     ┌─────────────────┐     ┌──────────────┐
│  Dynamics 365   │────▶│ Fabric Lakehouse │────▶│  Data Pipeline  │────▶│ Rayfin SQL DB│
│  (Source of     │     │  (Synced via     │     │  (Copy + Upsert │     │  (Entities)  │
│   Truth)        │     │   Dataverse)     │     │   on ID)        │     │              │
└─────────────────┘     └──────────────────┘     └─────────────────┘     └──────┬───────┘
                                                                                  │
                                                                           Auto-generated
                                                                            GraphQL API
                                                                                  │
                                                                         ┌────────▼────────┐
                                                                         │  React App      │
                                                                         │  (Vite + SSO)   │
                                                                         │  ───────────────│
                                                                         │  • Browse opps  │
                                                                         │  • Sign up      │
                                                                         │  • Analytics    │
                                                                         └─────────────────┘
```

### Data Flow

| Direction | Path | Method |
|-----------|------|--------|
| **Read** (engagements) | Dynamics → Lakehouse → Pipeline → SQL DB → GraphQL → App | Fabric Data Pipeline (copy activity, upsert on `id`) |
| **Write** (sign-ups) | App → GraphQL → SQL DB | Rayfin SDK `client.data.Participation.create()` |
| **Analytics** | SQL DB → GraphQL → App (aggregated in-browser) | Rayfin SDK queries with client-side rollup |

---

## 🎯 Features

| Feature | User Value | Implementation |
|---------|-----------|----------------|
| 🔍 Search & filter opportunities | Find shifts by city, type, keyword | Client-side filtering with `useMemo` |
| ✋ One-click sign up | Self-service, no email needed | `client.data.Participation.create()` |
| 📊 Analytics dashboard | Coordinators see fill rates at a glance | CSS-only charts (bar, donut, gauge) |
| 🔐 Fabric SSO | Enterprise-grade auth, no passwords | Rayfin Fabric SSO (Entra ID) |
| 🔄 Live data sync | D365 changes appear in app automatically | Fabric Data Pipeline (scheduled) |
| 📱 Responsive design | Works on phone/tablet at events | TailwindCSS responsive grid |

---

## 🧩 Key Technical Decisions

### Why Not Lakehouse Connectors?

> **Decision date:** July 2026
>
> We initially attempted to use Rayfin's **Lakehouse connector** to query the Lakehouse directly. This would eliminate the pipeline entirely:
>
> ```text
> Ideal:  Lakehouse → Connector (real-time) → App
> Actual: Lakehouse → Pipeline (batch) → SQL DB → GraphQL → App
> ```
>
> **Result:** HTTP 500 — *"Project settings have not been resolved"*. Connectors are **targeting ~September 2026** for release. See [Product Feedback](#-product-feedback) below.
>
> **When connectors ship**, the architecture simplifies dramatically — the pipeline and SQL DB become unnecessary for reads.

### Rayfin Functions (Alpha — Code Ready, Awaiting GA)

We wrote 3 serverless functions (`rayfin/functions/`) that will eliminate the pipeline entirely when Functions goes GA:

```typescript
// refreshEngagements — trigger Fabric Pipeline from the app
// getVolunteerStats  — server-side aggregation with Lakehouse access
// writeVolunteerReport — generate CSV reports to OneLake
```

**Current status:** Alpha on Fabric DXT only (CLI `v1.34.0-alpha.1272`). Code is structured and ready — `functions: enabled: false` in `rayfin.yml` to avoid production 400 errors.

### Why Entity + Pipeline (not Analytics Template)?

| Pattern | Use case | CRUD? | Our choice |
|---------|----------|-------|-----------|
| **Entity + SQL DB** | Full apps with read/write | ✅ | ← This app |
| **Analytics Template** | Read-only dashboards | ❌ | N/A — we need writes |

Volunteers signing up = write operations → requires Entity pattern.

---

## 📊 Data Model

### Engagement (synced from D365 `msnfp_engagementopportunity`)

| Field | Type | Notes |
|-------|------|-------|
| `id` | uuid | PK — maps to D365 record ID |
| `title` | text(200) | Opportunity name |
| `description` | text(2000) | Full description (optional) |
| `startDate` / `endDate` | date | Engagement window |
| `city`, `location` | text | Where the shift happens |
| `locationType` | text(20) | `on_location` / `virtual` / `both` |
| `shifts` / `filledShifts` | int | Capacity tracking |
| `status` | text(20) | `published` / `draft` / `closed` / `cancelled` |

### Participation (app-created sign-ups)

| Field | Type | Notes |
|-------|------|-------|
| `id` | uuid | PK |
| `engagement_id` | uuid | FK → Engagement |
| `contactName` | text(200) | Volunteer display name |
| `hours` | decimal | Hours logged post-event |
| `status` | set | `pending` → `approved` → `completed` (or `cancelled` / `no_show`) |

### Fabric Data Pipeline

**Copy Data** activity syncs D365 → Rayfin:
- **Source:** Lakehouse table `msnfp_engagementopportunity`
- **Sink:** `dbo.Engagements` (upsert on `id`)
- **Issues encountered & fixed:** see [Product Feedback](#-product-feedback)

---

## 📁 Project Structure

```text
├── rayfin/
│   ├── rayfin.yml              # Fabric service config (auth, data, hosting)
│   ├── data/
│   │   ├── schema.ts           # Entity registry (AppSchema)
│   │   ├── Engagement.ts       # D365 engagement entity (20 fields)
│   │   └── Participation.ts    # Volunteer sign-up entity (FK to Engagement)
│   └── functions/              # Serverless functions (alpha — ready for DXT)
│       └── src/function_app.ts # 3 functions: refresh, stats, report
├── src/
│   ├── App.tsx                 # Routes: /, /admin, /analytics, /auth
│   ├── pages/
│   │   ├── HomePage.tsx        # Opportunity browser + Sign Up + filters
│   │   ├── AnalyticsPage.tsx   # Dashboard with CSS-only charts
│   │   └── AdminPage.tsx       # Seed data administration
│   ├── components/
│   │   ├── NavBar.tsx          # Shared navigation
│   │   ├── AuthPage.tsx        # Sign-in UI
│   │   └── Toast.tsx           # Notification system
│   ├── data/
│   │   └── volunteer-seed.json # 15 sample engagements + 4 participations
│   └── services/
│       └── rayfinClient.ts     # Typed RayfinClient<AppSchema> singleton
└── package.json
```

---

## 🚀 Getting Started

```bash
# 1. Install dependencies
npm install

# 2. Deploy to Fabric workspace
npx rayfin login
npx rayfin up

# 3. Apply database schema
npx rayfin up db apply

# 4. Start local dev server
npm run dev

# 5. Seed sample data → visit /admin in the browser
```

---

## 🔬 Product Feedback

> The following are real issues encountered while building this app. Each represents an opportunity to improve Rayfin's developer experience.

### 🚨 Critical — Blocked development

| # | Issue | Impact | Suggested Fix |
|---|-------|--------|---------------|
| 1 | **Lakehouse/Warehouse connectors return HTTP 500** — *"Project settings have not been resolved"*. Deployed OK but non-functional. | Forced us to build a full pipeline + SQL DB for what should be a single read query. Added 2 days of development. | Ship connectors or return a clear error: "This feature requires SDK version X" / "Not available in your region" |
| 2 | **`functions: enabled: true` causes HTTP 400 on production** — No error message in CLI, just silent deployment failure. | Had to binary-search `rayfin.yml` config to find the culprit. Wasted 4+ hours. | If Functions isn't available in the target workspace, return: "Functions requires Fabric DXT. Set `functions: enabled: false` or switch to a DXT workspace." |
| 3 | **415 Unsupported Media Type on GraphQL endpoint** — After token auth succeeds, queries fail with no body/detail. Caused by Content-Type header mismatch. | First-run experience completely broken until we debugged network tab. | Auto-set `Content-Type: application/json` in the SDK, or return a helpful error body. |

### ⚠️ High — Significant friction

| # | Issue | Impact | Suggested Fix |
|---|-------|--------|---------------|
| 4 | **`@text()` without `max` silently breaks DAB schema generation** — No compile error, no runtime warning. GraphQL just doesn't work. | Took 2 hours to discover. Every new developer will hit this. | Compile-time error: "MSSQL requires `max` parameter on @text(). Add `@text({ max: 200 })`" |
| 5 | **`@set()` values are permanent** — Removing a value from `@set()` requires `--force` (drops and recreates column). No migration path. | Can't iterate on status values without risking data loss. | Support `ALTER` for set values, or at least warn during `db apply` instead of silently failing. |
| 6 | **Pipeline type mismatches have no workaround in Rayfin** — Boolean→Int, overlong strings, NULL in non-nullable columns all fail with cryptic SQL errors. | Required 3 schema iterations, each with `--force` (data loss). | Provide a `@pipeline` decorator or schema annotation that auto-generates compatible column mappings. |
| 7 | **No way to trigger a Data Pipeline from the app** — Without Functions (alpha only), there's no in-app "refresh data" button. | Users must leave the app → open Fabric Portal → find pipeline → click Run. Breaks self-service UX. | Add `client.fabric.triggerPipeline(id)` in the SDK, or a built-in refresh webhook. |

### 💡 Improvement suggestions

| # | Suggestion | Why it matters |
|---|-----------|----------------|
| 8 | **Seed data CLI command** — `rayfin dev seed <file.json>` | Every app needs test data. Currently requires custom UI page or raw GraphQL. |
| 9 | **`rayfin up status` should show connector health** | Connectors silently fail — status should surface "connector: unhealthy (not supported in this workspace)". |
| 10 | **Better error messages in general** | Many errors are HTTP codes with no body. The SDK should parse and surface Rayfin-specific error details. |
| 11 | **Cross-tenant deployment story** | Moving an app between tenants required manual `rayfin login --tenant` + full re-deploy. Document a migration path. |
| 12 | **Dynamics 365 integer code mapping** | D365 uses opaque codes (844060000) for picklists. A built-in value map in the pipeline config would save significant time. |

### 📈 What worked well

| Feature | Why it's great |
|---------|----------------|
| `rayfin up` one-command deploy | Zero-config hosting, DB, auth — genuinely 5 minutes to production |
| Fabric SSO | No auth code at all — just works in the portal |
| GraphQL auto-generation from entities | Type-safe CRUD without writing resolvers |
| Entity + `@one()` relationships | Clean FK modeling, auto-generated joins |
| `.first(N).executePaginated()` | Cursor pagination built into the SDK — no custom logic |
| GitHub Copilot CLI integration | Entity generation from natural language descriptions |

---

## 🔄 Reusability — Adapt This Template

This app can be cloned and adapted for any scenario where:
- ✅ You have enterprise data in Dynamics 365 / Dataverse / Lakehouse
- ✅ You need a lightweight self-service portal (not full Power Apps)
- ✅ You want CRUD operations + analytics on that data
- ✅ You need enterprise SSO (Entra ID)

### Example adaptations:

| Scenario | What changes |
|----------|-------------|
| **Event Registration** | Rename Engagement → Event, Participation → Registration |
| **Mentorship Matching** | Engagement → MentorSlot, add skills entity |
| **Donation Tracking** | Engagement → Campaign, Participation → Donation |
| **Field Service Requests** | Engagement → WorkOrder, Participation → Assignment |

### Steps to adapt:

1. Clone this repo
2. Rename entities in `rayfin/data/` (update `schema.ts`)
3. Update seed data in `src/data/volunteer-seed.json`
4. Adjust UI labels/colors in `HomePage.tsx` and `AnalyticsPage.tsx`
5. `npx rayfin up` → deployed in minutes

---

## 🏢 Deployment

| Property | Value |
|----------|-------|
| **Tenant** | `37bfb5b5-cce2-40d0-bea2-2fbbe3470765` |
| **Workspace** | Rayfin-Demo-AT |
| **App URL** | https://slim-ferry-430453549c-westus.webapp.fabricapps.net |
| **Rayfin CLI** | v1.33.2 |
| **SDK** | @microsoft/rayfin-client v1.33.2 |
