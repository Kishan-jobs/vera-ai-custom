# VeraAI — AI-Powered Merchant Communication & Management Platform

**VeraAI** is an independently branded, full-stack SaaS platform for context-aware merchant and customer communication on WhatsApp. Built with **Node.js + Express (ES Modules)**, **PostgreSQL + Prisma ORM (Neon)**, **React + Vite + Tailwind CSS + shadcn/ui**, and a **provider-independent LLM engine** (Google Gemini primary + OpenAI/Anthropic/DeepSeek/Groq adapters + 26 deterministic fallback templates).

It combines a production-ready **React SaaS Command Center** (analytics, merchant & category management, trigger queue, live conversation simulator, prompt studio, AI telemetry, RBAC) with **100% compatible `/v1/*` magicpin integration endpoints**.

---

## What VeraAI Does

VeraAI automates **proactive outbound outreach** and **multi-turn inbound conversations** for hyperlocal businesses (restaurants, dental clinics, salons, pharmacies, gyms).

Instead of sending generic bulk blasts, VeraAI listens to real business events (*triggers* like a drop in calls, an unverified Google Business Profile, an upcoming festival/IPL match, or a customer due for a refill/checkup), combines **4 structured database contexts**, and generates one concise, action-oriented WhatsApp message—either **from VeraAI to the merchant** or **from the merchant to their customer**.

---

## What Problem It Solves

| Real-World Problem | How VeraAI Solves It |
|---|---|
| **Generic spam gets ignored or blocked** | **4-Context Grounding**: Every message uses the merchant's actual name, locality, active offers, 30-day metrics, and industry voice (`Category + Merchant + Trigger + Customer`). |
| **LLMs hallucinate prices, URLs, or taboo words** | **Strict Post-Repair Guardrails**: Zod schema validation, automatic URL stripping, and post-repair `vocab_taboo` enforcement guarantee zero policy violations. |
| **LLM outages or timeouts crash workflows** | **Zero-Crash Deterministic Fallback**: If an API key is missing, rate-limited, or invalid, VeraAI seamlessly falls back to **26 grounded trigger-kind templates** and logs the reason. |
| **Bots get trapped in WhatsApp auto-reply loops** | **3-Stage Auto-Reply Escalation**: Detects English & Hinglish canned business replies, bridges once (`1st`), backs off 24h (`2nd`), and closes gracefully (`3rd+`) using a persistent per-merchant counter. |
| **Over-messaging & duplicate alerts** | **Priority Tick & Suppression Engine**: Ranks urgent events first, caps to **1 message per merchant per tick**, and deduplicates via PostgreSQL `SuppressionRecord` keys. |
| **No visibility into AI behavior** | **Full Observability & Prompt Studio**: Every LLM run logs latency, tokens, validation notes, and fallback status; admins can version prompts and switch providers live without redeploying. |

---

## Screenshots

### 1. Platform Overview & Interactive Telemetry
![VeraAI Platform Overview](docs/screenshots/02-overview.png)

### 2. Multi-Turn Conversation Inbox & Intent Simulator
![VeraAI Conversations & Intent Simulator](docs/screenshots/03-conversations.png)

### 3. Priority Trigger Queue & Suppression Engine
![VeraAI Triggers & Tick Orchestrator](docs/screenshots/04-triggers.png)

### 4. AI Models, Prompt Studio & 4-Context Playground
![VeraAI Live Compose Playground](docs/screenshots/05-playground.png)

### 5. Role-Based Sign In
![VeraAI Sign In](docs/screenshots/01-login.png)

---

## Application Flow

### Decision & Composition Flow Diagram

```mermaid
flowchart TD
    A["4 Contexts in PostgreSQL\n(Category + Merchant + Trigger + Customer?)"] --> B["Tick Engine (/v1/tick)\nFilter suppressed keys + Sort by urgency"]
    B --> C["1 Action per Merchant per Tick\nRender active PromptTemplate"]
    C --> D{"LLM API Key\nConfigured?"}
    D -- Yes --> E["Call Active Provider\n(Gemini / OpenAI / Anthropic / DeepSeek / Groq)"]
    D -- No --> F["26 Deterministic Fallback Templates"]
    E --> G["Zod Schema + URL Stripper\n+ Post-Repair vocab_taboo Check"]
    G -- Valid --> H["Log SUCCESS / REPAIRED\nSave Conversation & Outbound Message"]
    G -- Invalid / Timeout --> F
    F --> I["Log FALLBACK\nSave Grounded Message"]

    J["Inbound Reply (/v1/reply)"] --> K["Intent & Auto-Reply Classifier"]
    K -->|hostile / no| L["Close Conversation (end)"]
    K -->|wait| M["Back Off 1 Hour (wait)"]
    K -->|auto_reply| N{"Consecutive\nAuto-Replies?"}
    N -->|1st| O["Send Bridging Message"]
    N -->|2nd| P["Back Off 24h (wait)"]
    N -->|3rd+| L
    K -->|commit / yes| Q["Immediate Execution Reply"]
    K -->|question / unknown| R["Context-Grounded Reply"]
```

### Request Sequence Diagram

```mermaid
sequenceDiagram
    autonumber
    participant Ext as magicpin / Event Producer
    participant API as Express API (/v1/* & /api/v1/*)
    participant DB as Neon PostgreSQL (Prisma)
    participant AI as AiGateway (Gemini + Guardrails)
    participant UI as React SaaS Dashboard

    Ext->>API: POST /v1/context (category, merchant, customer, trigger + version)
    API->>DB: Optimistic version check (200 OK / 409 stale_version)
    Ext->>API: POST /v1/tick (or Operator clicks "Run Tick Engine" in UI)
    API->>DB: Load unsuppressed triggers, sort by urgency + kind boost (1 per merchant)
    API->>AI: Compose(Category, Merchant, Trigger, Customer?)
    AI->>AI: Render active PromptTemplate -> Call LLM -> Zod + URL + Taboo validation
    alt Valid LLM JSON
        AI-->>API: Structured message + rationale (logged as SUCCESS / REPAIRED)
    else Timeout / Invalid / No Key
        AI-->>API: Grounded template from 26 trigger kinds (logged as FALLBACK)
    end
    API->>DB: Save Conversation, Message, SuppressionRecord, AiExecutionLog
    Ext->>API: POST /v1/reply (merchant/customer reply)
    API->>AI: Intent classification (hostile, commit, question, wait, no, auto_reply)
    API->>DB: Update autoReplyCount, Conversation status & Message history
    UI->>API: Live analytics, Conversation Simulator, Prompt Playground, AI Logs
```

---

## How It Can Be Used in magicpin

VeraAI is built as a drop-in engagement engine for a hyperlocal commerce platform like **magicpin** (which connects local restaurants, pharmacies, salons, clinics, and retail merchants with nearby customers):

1. **Drop-In Event & Context Sync (`/v1/context`)**:
   - magicpin's data pipeline pushes versioned `category` rules (tone + banned words), `merchant` snapshots (views, calls, active magicpin deals, subscription status), `customer` records, and real-time `trigger` events directly to `/v1/context`.
2. **Automated Merchant Lifecycle & Revenue Recovery (`/v1/tick`)**:
   - **Restaurants**: Trigger `ipl_match_today` or `festival_upcoming` to nudge owners to activate match-night delivery combos, or `perf_dip` / `gbp_unverified` when discovery traffic drops.
   - **Pharmacies**: Trigger `supply_alert` for urgent batch recalls or `chronic_refill_due` (`send_as: "merchant_on_behalf"`) to remind loyal customers to reorder monthly medicines.
   - **Salons & Clinics**: Trigger `bridal_followup`, `recall_due`, or `trial_followup` to bring lapsed customers back without manual staff follow-up.
   - **Subscription Retention**: Trigger `renewal_due` and `winback_eligible` with exact days remaining and plan ROI metrics.
3. **Two-Way WhatsApp Reply Handling (`/v1/reply`)**:
   - When a merchant replies *"ok let's do it"* (`commit`), VeraAI skips extra qualification and executes immediately.
   - When a merchant's WhatsApp Business account sends an automated away message (`auto_reply`), VeraAI handles the 24-hour backoff automatically so magicpin never wastes engagement turns.
4. **Operations & Growth Team Control Center (`/api/v1/*` Dashboard)**:
   - magicpin account managers (`MANAGER` / `OPERATOR` / `VIEWER`) can monitor live engagement charts, inspect why a message was sent (`rationale`), test new Hinglish/English prompts in the **Live Compose Playground**, and audit AI fallback rates in real time.

---

## Key Capabilities

- **4-Context AI Composition Engine**: Synthesizes `Category` (voice tone, `vocab_taboo`, peer stats, clinical/industry digest) + `Merchant` (owner name, locality, active offers, 30d performance, review themes) + `Trigger` (kind, urgency, suppression key, payload) + optional `Customer` context into one grounded WhatsApp message.
- **Zero-Crash Deterministic Fallback**: If no LLM key is configured, the provider times out, or output fails validation, VeraAI falls back to **26 grounded trigger-kind templates** across merchant, customer, and market events.
- **Strict Post-Repair Guardrails**: Extracts JSON, strips disallowed URLs, normalizes CTA/sender enums with **Zod**, and strictly enforces category `vocab_taboo` filtering *after* repair.
- **Multi-Turn Intent & Auto-Reply Escalation**:
  - Classifies English & Hinglish replies into `hostile`, `no`, `wait`, `commit`, `question`, `yes`, `auto_reply`, or `unknown`.
  - Tracks consecutive WhatsApp Business auto-replies per merchant in PostgreSQL (`1st` -> bridging message, `2nd` -> `wait` 24h, `3rd+` -> `end` gracefully).
- **Versioned Context Ingestion**: Optimistic version control on `category`, `merchant`, `customer`, and `trigger` (`200` idempotent on equal version, atomic upsert on newer version, `409 Conflict` on stale version).
- **Interactive SaaS Dashboard**:
  - Timeframe (`7D`/`14D`/`30D`) and source (`All`/`Live`/`Seeded Demo`) analytics filtering with **Recharts**.
  - Quick Command Palette (`⌘K` / `Ctrl+K`), Dark/Light theme persistence, and live Neon DB + LLM status badge.
  - Merchant & Category editors, Trigger queue + manual Tick Runner, Split-pane Conversation Simulator, Versioned Prompt Studio + 4-Context Playground, AI Execution Log Inspector, RBAC User Management, and Audit Trail.

---

## System Architecture

```mermaid
flowchart LR
    UI["React + Vite Dashboard\n(Tailwind + shadcn/ui + Recharts)"] -->|JWT Bearer /api/v1/*| API["Express.js REST API\n(Zod + RBAC + Pino)"]
    EXT["External Caller / Judge Harness"] -->|/v1/context, /v1/tick, /v1/reply| API

    API --> SVC["Domain Services\n(Context, Tick, Reply, Prompts, Analytics)"]
    SVC --> DB[("PostgreSQL / Neon\nvia Prisma ORM")]
    SVC --> AI["AiGateway & ComposerService"]

    AI --> LLM["LLM Providers\n(Gemini / OpenAI / Anthropic / DeepSeek / Groq)"]
    AI --> VAL["Zod + URL + Taboo Guardrails"]
    VAL -->|Valid| LOG["AiExecutionLog (SUCCESS / REPAIRED)"]
    VAL -->|Invalid / Timeout / No Key| FB["26 Deterministic Fallback Templates"]
    FB --> LOG
```

### How It Works End-to-End

1. **Context Ingestion (`POST /v1/context` or Dashboard Forms)**:
   - Categories, merchants, customers, and triggers are stored with explicit `version` integers and JSONB payloads in PostgreSQL (`Category`, `Merchant`, `Customer`, `Trigger`).
   - Demo data is flagged with `isDemo: true` and can be cleared or restored anytime from **Settings**.
2. **Proactive Dispatch (`POST /v1/tick` or "Run Tick Engine" button)**:
   - Loads pending/available triggers, excludes any `suppressionKey` present in `SuppressionRecord`, scores triggers (`urgency + kind boost`), caps actions per tick (`20`), and limits to **1 action per merchant per tick**.
   - Calls `ComposerService.compose()`, persists a new `Conversation` and outbound `Message`, marks the trigger `DISPATCHED`, and records the `suppressionKey`.
3. **Multi-Turn Replies (`POST /v1/reply` or Conversations Simulator)**:
   - Classifies the incoming message (`classifyIntent`) and updates the merchant's `autoReplyCount` in PostgreSQL.
   - Routes `hostile` / `no` -> `end`, `wait` -> `wait`, `auto_reply` -> 3-stage escalation, `commit` / `yes` -> immediate execution response, and `question` / `unknown` -> context-grounded reply, with anti-repetition protection.
4. **AI Observability & Prompt Versioning**:
   - Every compose/reply/preview invocation writes an `AiExecutionLog` entry (`SUCCESS`, `REPAIRED`, `FALLBACK`, `FAILED`, latency, token counts, validation notes, prompt version).
   - Admins/Managers can publish new `PromptTemplate` versions and switch providers/models without redeploying.

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 18, Vite, JavaScript (JSX), Tailwind CSS, Radix UI (shadcn/ui), Framer Motion, Lucide React, Recharts, React Router, TanStack Query |
| **Backend** | Node.js (ES Modules), Express.js, Prisma ORM, Zod, JWT (`jsonwebtoken`), `bcryptjs`, Pino logger, Helmet, Swagger UI |
| **Database** | PostgreSQL (Neon Serverless Postgres or Docker PostgreSQL 16) |
| **AI** | `@google/genai` (Gemini default) + native `fetch` adapters for OpenAI, Anthropic, DeepSeek, Groq |
| **Testing & Lint** | Vitest, Supertest, React Testing Library, ESLint |

---

## Project Structure

```text
my-ai-platform/
├── package.json                 # Root workspace scripts (npm run dev, test, lint, build)
├── docker-compose.yml           # Local PostgreSQL 16 fallback
├── .env.example                 # Environment variable template (zero secrets)
├── render.yaml                  # Render backend + static frontend blueprint
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma        # 14 PostgreSQL models + UserRole enum
│   │   ├── migrations/          # Prisma SQL migrations
│   │   └── seed.js              # Seeds RBAC users, prompts, settings, demo dataset
│   ├── src/
│   │   ├── app.js               # Express app, Helmet, CORS, Swagger, routers
│   │   ├── server.js            # HTTP server & graceful shutdown
│   │   ├── config/              # Zod env validation & OpenAPI spec
│   │   ├── lib/                 # Prisma singleton, Pino logger, errors, AES-256-GCM crypto
│   │   ├── middleware/          # JWT auth, RBAC guards, Zod validation, error handler
│   │   ├── ai/                  # Provider factory, Gemini/OpenAI/Anthropic adapters, validator, intent classifier, 26 fallback templates
│   │   └── modules/             # challenge, auth, users, analytics, merchants, triggers, conversations, prompts, ai-monitoring, settings, ingestion
│   └── tests/                   # Unit & PostgreSQL integration tests
└── frontend/
    └── src/
        ├── App.jsx              # Lazy-loaded routes, Auth/Theme/Query/Toast providers
        ├── lib/api.js           # Fetch wrapper with automatic JWT refresh
        ├── components/          # AppShell (+ ⌘K palette), StatCard, shadcn/ui primitives
        ├── pages/               # Overview, Merchants, Conversations, Triggers, AiMonitoring, AiConfig, Users, Settings, Login
        └── test/                # Frontend component tests
```

---

## API Overview

### Challenge Compatibility Endpoints (`/v1/*`)
- `GET /v1/healthz` — Liveness probe + context counts (`category`, `merchant`, `customer`, `trigger`)
- `GET /v1/metadata` — Service/team/model metadata
- `POST /v1/context` — Versioned context ingestion (`200` / `400` / `409 stale_version`)
- `POST /v1/tick` — Prioritize & compose proactive actions
- `POST /v1/reply` — Classify intent & return `{ action: "send" | "wait" | "end", ... }`
- `POST /v1/teardown` — Clear runtime challenge state

### Platform REST APIs (`/api/v1/*`, JWT Protected)
- `/api/v1/auth/*` — `login`, `refresh`, `logout`, `me`
- `/api/v1/analytics/overview` — Filterable KPIs, time series, intent & trigger charts
- `/api/v1/merchants/*` — Merchants, categories, customers CRUD
- `/api/v1/triggers/*` — Trigger queue, manual tick runner, suppression management
- `/api/v1/conversations/*` — Threads, message timeline, interactive reply simulator
- `/api/v1/prompts/*` — Versioned prompt templates & 4-context preview playground
- `/api/v1/ai-monitoring/*` — Execution logs & runtime provider config
- `/api/v1/users/*` — RBAC user management (`ADMIN`, `MANAGER`, `OPERATOR`, `VIEWER`)
- `/api/v1/settings/*` — Tick/auto-reply rules, audit logs, demo data seed/clear
- **Interactive Swagger Docs**: `http://localhost:8080/api/docs`

---

## Running Locally

### 1. Prerequisites
- Node.js `v20+` (developed on `v24.13.1`)
- A **Neon PostgreSQL** database (or local Docker PostgreSQL via `docker compose up -d`)

### 2. Environment Setup
```bash
cp .env.example backend/.env
```
Update `backend/.env`:
- `DATABASE_URL`: Your Neon (or local) PostgreSQL connection string
- `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET`: Strong random strings
- `LLM_API_KEY`: Optional Gemini API key from Google AI Studio (`aistudio.google.com`). If omitted or invalid, deterministic fallback activates automatically.

### 3. Install, Migrate & Seed
```bash
npm install
npm --prefix backend install
npm --prefix frontend install
npm --prefix backend run prisma:deploy
npm --prefix backend run prisma:seed
```

### 4. Start Development Servers
```bash
npm run dev
```
- **Dashboard**: `http://localhost:5173`
- **API & Swagger**: `http://localhost:8080/api/docs`

#### Seeded Login Accounts (Password: `ChangeMe123!`)
| Role | Email | Capabilities |
|---|---|---|
| `ADMIN` | `admin@veraai.local` | Full access (users, settings, demo data reset, AI keys, all ops) |
| `MANAGER` | `manager@veraai.local` | Merchants, categories, prompts, AI config, triggers, analytics |
| `OPERATOR` | `operator@veraai.local` | Conversations simulator, merchant edits, trigger execution |

---

## Testing, Linting & Production Build

```bash
npm --prefix backend run lint
npm --prefix backend test
npm --prefix frontend run lint
npm --prefix frontend test
npm --prefix frontend run build
```

---

## Deployment

`render.yaml` is pre-configured for **Render**:
1. Provision a PostgreSQL database (Neon or Render Postgres).
2. Deploy `backend/` as a Node Web Service (`npm install && npx prisma generate && npx prisma migrate deploy`, start: `npm start`). Run `npm run prisma:seed` once to initialize default users and prompts.
3. Deploy `frontend/` as a Static Site (`npm install && npm run build`, publish `dist/`) with `VITE_API_BASE_URL` pointing to your backend URL.
