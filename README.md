# VeraAI — AI-Powered Merchant Communication & Management Platform

VeraAI is an independently branded SaaS platform built with **Node.js + Express (ESM)**, **PostgreSQL + Prisma ORM**, **React + Vite + Tailwind CSS + shadcn/ui**, and a **provider-independent AI composition engine** (Gemini default + 26 deterministic fallback templates).

It preserves 100% endpoint compatibility with the `/v1/*` Magicpin challenge contracts (`/v1/healthz`, `/v1/metadata`, `/v1/context`, `/v1/tick`, `/v1/reply`, `/v1/teardown`) while adding full PostgreSQL persistence, JWT authentication, RBAC, prompt versioning, AI telemetry, and an interactive admin dashboard.

---

## Tech Stack

- **Frontend**: React 18, Vite, JavaScript (JSX), Tailwind CSS, shadcn/ui (Radix UI), Framer Motion, Lucide React, Recharts, React Router, TanStack Query
- **Backend**: Node.js (ESM), Express.js, Prisma ORM, PostgreSQL, JWT + bcryptjs, Zod, Pino, Swagger UI
- **AI Layer**: Google Gemini (`@google/genai`) + OpenAI / Anthropic / DeepSeek / Groq adapters, Zod + taboo-word guardrails, 26-trigger deterministic fallback templates

---

## Quick Start (Local Development)

### 1. Start PostgreSQL
```bash
docker compose up -d
```
*(Or point `backend/.env` `DATABASE_URL` to your local PostgreSQL instance.)*

### 2. Configure Environment
```bash
cp .env.example backend/.env
# Edit backend/.env with your DATABASE_URL, JWT secrets, and optional LLM_API_KEY
```

### 3. Install, Migrate & Seed
```bash
npm --prefix backend install
npm --prefix frontend install
npm --prefix backend run prisma:migrate -- --name init
npm --prefix backend run prisma:seed
```

### 4. Run Backend & Frontend
```bash
# Terminal 1 (Backend on :8080)
npm --prefix backend run dev

# Terminal 2 (Frontend on :5173)
npm --prefix frontend run dev
```

- **Dashboard**: http://localhost:5173 (Default seeded admin: `admin@veraai.local` / `ChangeMe123!`)
- **OpenAPI Docs**: http://localhost:8080/api/docs
- **Challenge Endpoints**: `GET /v1/healthz`, `GET /v1/metadata`, `POST /v1/context`, `POST /v1/tick`, `POST /v1/reply`, `POST /v1/teardown`

---

## Testing & Verification

```bash
npm --prefix backend run lint
npm --prefix backend test
npm --prefix frontend run lint
npm --prefix frontend test
npm --prefix frontend run build
```
