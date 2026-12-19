# YearLens — Honest Year-in-Review Analyst

A GenAI-powered reflection assistant built with **React + plain JavaScript**, **Node.js + Express (ES Modules)**, **LangChain.js (`@langchain/openrouter`)**, and **OpenRouter**.

YearLens transforms heterogeneous personal or team artifacts (journal notes, markdown retrospectives, `.ics` calendar exports, expense/activity CSVs, and JSON project logs) into honest, evidence-backed reflection:

1. **Bring Your Year** — Multi-format upload, paste, one-click Personal & Team sample datasets, per-item privacy toggles, and custom redacted keywords.
2. **Insights** — GenAI synthesis via LangChain uncovering patterns, turning points, blind spots, a Monthly Energy Pulse SVG chart (never fabricating empty months), clickable `[ev_XXX]` citation chips, and a dedicated *Where the Evidence Is Thin* panel.
3. **Ask & Challenge** — Grounded SSE-streaming Q&A plus a first-class **Challenge This** flow that reshapes conclusions with your context and logs every change in a **Revision Log**.
4. **Year-Ahead Plan** — Realistic themes, small experiments, and *Stop / Protect / Watch* guardrails linked strictly to active/reshaped insights (auto-flagged when insights change).
5. **Shareable Story** — Dual-layer privacy-enforced narrative generation (pre-prompt stripping + post-generation leak verifier), owner-only Privacy Audit, safe Markdown / CSP-hardened HTML export, and Print-to-PDF.

## Live Deployment

- **Frontend (Vercel):** https://yearlens.vercel.app
- **Backend API (Render):** https://yearlens.onrender.com
- **Health Check:** https://yearlens.onrender.com/api/health

> _Note: Render's free tier may take ~20–40 seconds to wake on the first request after inactivity._

## Quick Start

### 1. Backend (`Backend/`)
Ensure `Backend/.env` contains your `OPENROUTER_API_KEY` (see [Backend/.env.example](Backend/.env.example) for all configurable options such as `OPENROUTER_MODEL` and `OPENROUTER_FALLBACK_MODEL`).

```bash
cd Backend
npm run dev
```

Starts at `http://localhost:3001` (health check: `GET /api/health`).

### 2. Frontend (`Frontend/`)
```bash
cd Frontend
npm run dev
```

Starts at `http://localhost:5173` and proxies `/api` requests to the backend.

## Verification Commands

```bash
# Backend unit & integration tests (mocked LangChain provider; no API key required)
cd Backend
npm test

# Frontend tests, ESLint, and production build
cd Frontend
npm test
npm run lint
npm run build
```

## Security & Privacy Highlights
- `OPENROUTER_API_KEY` stays strictly server-side in `Backend/.env`.
- Memory-only uploads with strict extension allowlist (`.md`, `.txt`, `.csv`, `.ics`, `.json`), size (5 MB), and count (10) caps.
- Prompt-injection isolation wraps untrusted user records inside `<evidence_data>` blocks with explicit system guardrails.
- Dual-layer privacy enforcement strips `isPrivate` entries and redacted terms before calling the story model, scans the generated output deterministically after, and blocks export (`409`) if any leak is found.
- Standalone HTML exports escape all interpolated text and attach a restrictive `Content-Security-Policy` header with zero scripts; CSV helpers neutralize formula-injection characters.
- React JSX escaping everywhere (no `dangerouslySetInnerHTML`), `helmet`, strict CORS allowlist, and rate limiting on AI endpoints.

## Project Structure

```text
YearLens/
├── Backend/
│   ├── .env.example
│   └── src/
│       ├── ai/
│       │   ├── chains/          # analyze, challenge, chat, plan, story
│       │   ├── citationValidator.js
│       │   ├── contextBudget.js
│       │   ├── openRouterClient.js
│       │   ├── prompts.js
│       │   └── structuredRunner.js
│       ├── middleware/          # upload, rateLimit, errorHandler
│       ├── parsers/             # text, csv, ics, json + dedupe/IDs
│       ├── privacy/             # privacyFilter + leakVerifier
│       ├── routes/              # health, workspace, analysis, chat, plan, story
│       ├── sampleData/          # personalYear + teamYear datasets
│       ├── schemas/             # Zod API & AI output schemas
│       ├── services/            # analysis, chat, plan, story
│       ├── store/               # workspaceStore w/ content-hash cache
│       └── __tests__/           # Vitest + Supertest suite
└── Frontend/
    └── src/
        ├── api/client.js        # Fetch + SSE stream reader
        ├── context/             # Connected WorkspaceContext
        ├── hooks/useFocusTrap.js
        ├── components/          # StageNav, EvidenceDrawer, PulseChart, ChallengeModal, etc.
        ├── features/            # ingest, insights, chat, plan, story
        ├── styles/              # Editorial design tokens & responsive CSS
        └── __tests__/           # Vitest + React Testing Library tests
```
