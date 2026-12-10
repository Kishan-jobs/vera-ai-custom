# VeraAI — Smart WhatsApp Assistant for Local Businesses

**Live Demo:** **[https://veraai-web.vercel.app](https://veraai-web.vercel.app)** · **API & Swagger Docs:** **[https://veraai-api.vercel.app/api/docs](https://veraai-api.vercel.app/api/docs)**  
*(Demo Sign-In: click **`Admin: admin@veraai.local`** or **`Operator: operator@veraai.local`** on the login screen — password `ChangeMe123!`)*

**VeraAI** is an AI-powered communication platform that helps local businesses—like **restaurants, dental clinics, salons, and pharmacies**—talk to their owners and customers on WhatsApp **automatically, accurately, and without spam**.

Instead of sending boring copy-paste blasts, VeraAI looks at what is actually happening in a business right now and writes one helpful, personalized message—while giving the team a live dashboard to track every reply.

---

## What Problem Does It Solve?

Most automated business bots fail for simple reasons:

1. **People ignore generic spam** — Messages like *"Grow your business today!"* get muted or blocked.
2. **AI sometimes makes things up** — Standard chatbots can invent fake discounts, add forbidden website links, or use the wrong tone for a clinic or salon.
3. **Bots get stuck talking to other bots** — Many shops have WhatsApp Business auto-replies (*"Thank you for contacting us, we will reply soon"*). Normal bots keep replying forever in a loop.
4. **Too many alerts at once** — If 3 alerts happen on the same day, messaging the shop owner 3 times feels annoying.
5. **If the AI service goes down, everything stops** — Without a backup plan, a slow or offline AI key breaks the whole app.

### How VeraAI Fixes Every One of These

| Everyday Problem | How VeraAI Handles It |
|---|---|
| **Generic spam** | Reads **4 pieces of real info** first: the business type, the shop's details/offers, the exact alert, and (if needed) the customer's visit history. |
| **AI making things up** | Double-checks every AI message before sending: removes links, blocks banned words, and ensures only real numbers/offers from the database are used. |
| **AI service offline** | Automatically switches to **26 built-in backup templates** so the app never crashes and still writes an accurate message. |
| **WhatsApp auto-reply loops** | Recognizes automatic away messages (in English & Hinglish): sends **1 polite nudge** the first time, **waits 24 hours** the second time, and **stops cleanly** the third time. |
| **Too many messages** | Picks only the **single most urgent alert** per shop at a time and remembers what was already sent so it never repeats itself. |

---

## Real-Life Examples (How Businesses & magicpin Use It)

Platforms like **magicpin** connect millions of local shops with nearby customers. Here is how VeraAI works in real life:

- **Dental Clinic**: If a clinic's phone calls drop by 22% this week, VeraAI messages the doctor by name with a quick offer to audit their profile. Or it messages a patient on the clinic's behalf when their 6-month cleaning is due, offering two real time slots.
- **Restaurant**: On an IPL match night or upcoming festival, VeraAI nudges the owner to promote their match-night delivery combo instead of generic dine-in ads.
- **Pharmacy**: If a medicine batch has a recall alert, VeraAI flags it immediately (`Urgent`). For regular customers, it reminds them before their monthly stock runs out.
- **Salon**: Follows up warmly with bridal clients or past visitors without staff having to remember manually.
- **Smart Reply Handling**: If a shop owner replies *"ok let's do it"*, VeraAI skips extra questions and moves straight to action. If they say *"stop messaging me"*, it closes the chat politely right away.

---

## How It Works (Simple Flow)

```mermaid
flowchart TD
    A["1. Business Info & Alert Arrives\n(Shop details + Offers + What just happened)"] --> B["2. Priority Check\nPick the most urgent alert & skip duplicates"]
    B --> C["3. Write Message\nUse Gemini AI (or safe built-in backup template)"]
    C --> D["4. Safety Check\nBlock banned words & remove unwanted links"]
    D --> E["5. Send & Save\nMessage is saved and shown in Dashboard"]

    F["6. Owner or Customer Replies"] --> G{"What did they mean?"}
    G -->|'ok let us do it'| H["Start action right away"]
    G -->|'how much?'| I["Answer using real shop facts"]
    G -->|'later / busy'| J["Wait 1 hour before following up"]
    G -->|'stop / not interested'| K["Close chat politely"]
    G -->|Auto-reply detected| L["Nudge once -> Wait 24h -> Close if no human replies"]
```

---

## Inside the Dashboard (Screenshots)

### 1. Overview & Live Charts
See how many shops, conversations, and AI messages are active at a glance, filter by **7 / 14 / 30 days**, and separate **Live Data** from **Seeded Demo Data**.
![VeraAI Platform Overview](docs/screenshots/02-overview.png)

### 2. Conversations Inbox & Reply Simulator
Read every WhatsApp-style thread, see *why* VeraAI sent each message, and test replies live with one-click simulation buttons.
![VeraAI Conversations & Intent Simulator](docs/screenshots/03-conversations.png)

### 3. Triggers & Priority Queue
View pending business alerts sorted by urgency, prevent duplicate alerts with suppression keys, and run the **Tick Engine** manually with one click.
![VeraAI Triggers & Tick Orchestrator](docs/screenshots/04-triggers.png)

### 4. AI Models, Prompt Editor & Live Playground
Switch AI providers (Gemini, OpenAI, Anthropic, DeepSeek, Groq), edit and version prompts without touching code, and preview messages safely before sending.
![VeraAI Live Compose Playground](docs/screenshots/05-playground.png)

### 5. Secure Login & Team Roles
Role-based sign-in (`ADMIN`, `MANAGER`, `OPERATOR`, `VIEWER`) so team members only see and edit what they are allowed to.
![VeraAI Sign In](docs/screenshots/01-login.png)

---

## Quick Technical Details (For Developers & Reviewers)

- **Frontend**: React, Vite, JavaScript (JSX), Tailwind CSS, shadcn/ui, Recharts, Framer Motion, TanStack Query, React Router
- **Backend**: Node.js, Express.js (ES Modules), Prisma ORM, Zod validation, JWT authentication + RBAC, Pino logging, Swagger API Docs (`/api/docs`)
- **Database**: PostgreSQL (hosted on Neon Serverless Postgres, or local Docker)
- **AI Engine**: `@google/genai` (Gemini default) + OpenAI / Anthropic / DeepSeek / Groq adapters + 26 deterministic fallback templates
- **API Compatibility**: Preserves all `/v1/*` magicpin endpoints (`/v1/healthz`, `/v1/metadata`, `/v1/context`, `/v1/tick`, `/v1/reply`, `/v1/teardown`) alongside `/api/v1/*` dashboard APIs.

<details>
<summary><strong>Click to expand: Project Structure, Local Setup & Testing Commands</strong></summary>

### Folder Structure
```text
my-ai-platform/
├── package.json             # Run both frontend & backend with `npm run dev`
├── docker-compose.yml       # Optional local PostgreSQL database
├── .env.example             # Example environment variables (no secrets)
├── render.yaml              # One-click Render deployment config
├── docs/screenshots/        # Dashboard UI screenshots
├── backend/
│   ├── prisma/              # Database schema, migrations, and demo seed script
│   ├── src/ai/              # LLM providers, safety validator, intent classifier, 26 templates
│   ├── src/modules/         # REST APIs (auth, merchants, triggers, conversations, prompts, analytics, settings)
│   └── tests/               # Unit & PostgreSQL integration tests
└── frontend/
    └── src/pages/           # All 9 interactive React dashboard pages
```

### Run Locally in 4 Steps

1. **Copy environment template**:
   ```bash
   cp .env.example backend/.env
   ```
   Set `DATABASE_URL` (your Neon or local Postgres URL) and optionally `LLM_API_KEY` (Google AI Studio Gemini key — if left blank, the safe backup templates run automatically).

2. **Install dependencies**:
   ```bash
   npm install
   npm --prefix backend install
   npm --prefix frontend install
   ```

3. **Set up database tables & sample demo data**:
   ```bash
   npm --prefix backend run prisma:deploy
   npm --prefix backend run prisma:seed
   ```

4. **Start the app**:
   ```bash
   npm run dev
   ```
   - Open **`http://localhost:5173`** (Demo admin login: `admin@veraai.local` / `ChangeMe123!`)
   - OpenAPI / Swagger Docs: **`http://localhost:8080/api/docs`**

### Verification Commands
```bash
npm --prefix backend run lint
npm --prefix backend test
npm --prefix frontend run lint
npm --prefix frontend test
npm --prefix frontend run build
```

</details>
