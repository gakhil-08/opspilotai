# CampusPilot AI

> **No lost context. No disconnected teams. No repeated work.**

**CampusPilot AI** is a unified organizational intelligence, collaboration, and knowledge-continuity platform built for the **Atlassian Ecosystem**. It bridges **Software Teams** (Engineering, DevOps, QA, Product, Customer Support) and **Business Teams** (Sales, Legal, HR, Marketing, Finance, Operations) inside one role-aware workspace powered natively by **Atlassian Forge** and **Atlassian Rovo Assistant** (workspace Q&A, structured document analysis, AI meeting agendas, and Rovo Voice dictation).

---

## Table of Contents

1. [Languages, Frameworks & Technology Stack](#1-languages-frameworks--technology-stack)
2. [Atlassian Products & Ecosystem Integrations](#2-atlassian-products--ecosystem-integrations)
3. [Detailed Summary of the Entire UI](#3-detailed-summary-of-the-entire-ui)
4. [Features Included & Why Each Feature Exists](#4-features-included--why-each-feature-exists)
5. [Role-Based Access Control (RBAC) & Privacy Guardrails](#5-role-based-access-control-rbac--privacy-guardrails)
6. [Backend API & Real-Time Architecture](#6-backend-api--real-time-architecture)
7. [Project Directory Structure](#7-project-directory-structure)
8. [Getting Started, Build & Tests](#8-getting-started-build--tests)

---

## 1. Languages, Frameworks & Technology Stack

### Core Programming Languages
| Language | Where It Is Used |
| --- | --- |
| **TypeScript (`^7.0.2`)** | Primary language across the entire full-stack codebase — React frontend (`src/`), Express backend (`server.ts`), Atlassian Forge & Rovo resolvers (`forge/src/`), domain engines (`src/engine/`), and automated unit/backend tests (`*.test.ts`). |
| **HTML5 (`index.html`)** | SPA entry point, viewport/meta configuration, and root mount container. |
| **CSS3 / Tailwind CSS v4 (`src/index.css`)** | Custom design tokens, Liquid Glass UI surfaces (`.liquid-glass-float`, `.liquid-glass-clear`), light/dark mode theming, spring keyframes, and custom scrollbars. |
| **YAML (`forge/manifest.yml`)** | Atlassian Forge app manifest declaring Jira, Confluence, Bitbucket, and Rovo Agent modules, actions, runtime, and OAuth scopes. |
| **JSON (`package.json`, `tsconfig.json`, `metadata.json`)** | Dependency management, TypeScript compiler configuration, and app metadata. |

### Libraries, Frameworks & Runtimes
| Layer | Technology | Purpose |
| --- | --- | --- |
| **Frontend UI** | **React 19 (`react`, `react-dom`)** | Component architecture, hooks, Suspense/error boundaries, and interactive workspace state. |
| **Build Tool** | **Vite 8 (`vite`, `@vitejs/plugin-react`)** | Fast HMR development middleware and optimized production bundling (`dist/`). |
| **Styling** | **Tailwind CSS 4 (`tailwindcss`, `@tailwindcss/vite`, `autoprefixer`)** | Utility-first layout, responsive design, and dark/light glassmorphism styling. |
| **Animations** | **Motion (`motion/react` v12)** | Physics-based spring transitions, staggered workbench card entrances, tactile checklist micro-interactions, smooth tab sliders, and reactive 2D login character animations. |
| **3D Spatial Engine** | **Three.js (`three`, `@types/three`)** | Interactive 3D Spatial Office / Orbit workspace with department zones, dynamic lighting controller, animated employee avatars, and real-time activity heatmaps. |
| **Icons** | **Lucide React (`lucide-react`)** | Clean, consistent iconography across navigation, workbenches, status badges, and modals. |
| **Backend Server** | **Node.js 22 + Express 4 (`express`, `tsx`, `dotenv`)** | Unified HTTP API server, HMAC session authentication, RBAC enforcement, Forge resolver bridge, and static SPA serving. |
| **Rovo Voice** | **Web Speech API (`SpeechRecognition`) + `SpeechSynthesis`** | Browser-native voice dictation and spoken Atlassian Rovo responses across the workspace and Floating Rovo Drawer. |
| **AI Intelligence** | **Atlassian Rovo Assistant (`forge/src/rovoAssistant.ts`)** | Primary grounded Rovo chat synthesis across Jira/JSM/Confluence/Bitbucket/Teamwork Graph, structured PDF/Word/Excel/PowerPoint document analysis, and Rovo meeting agenda generation. |
| **Atlassian Runtime** | **Atlassian Forge (`nodejs22.x`)** | Serverless resolver architecture (`forge/src/`) integrating Jira, Confluence, Bitbucket, Teamwork Graph, and Rovo Agent actions. |
| **Testing** | **Node Test Runner (`node:test`) + `tsx`** | 70 automated unit and backend integration tests covering RBAC, TF-IDF issue matching, expert ranking, PR readiness, Teamwork Graph pathfinding, meeting timers, sticky notes, 3D animations, and dynamic lighting. |

---

## 2. Atlassian Products & Ecosystem Integrations

CampusPilot AI is built natively around the **Atlassian Cloud & Forge ecosystem**. Below are all Atlassian products integrated into the platform (declared in `forge/manifest.yml` and surfaced in the workspace):

| Atlassian Product | Integration Type / Forge Modules & Scopes | Why It Is Used |
| --- | --- | --- |
| **Atlassian Forge** | `nodejs22.x` runtime, `campuspilot-resolver` (`forge/manifest.yml`) | Provides the secure, permission-scoped backend runtime hosting Jira/Confluence/Bitbucket resolvers and Rovo Agent actions. |
| **Jira Software** | `jira:issuePanel`, `jira:globalPage` (`read:jira-work`, `write:jira-work`, `read:jira-user`) | Powers engineering issue triage, sprint/project milestone tracking, issue checklists, priority/assignee metrics, and interactive Jira Analyst Charts. |
| **Jira Service Management (JSM)** | `read:servicedesk-request`, `read:jira-work` | Powers **Resolve** — detecting exact duplicate vs. similar support tickets via TF-IDF cosine similarity and surfacing verified past fixes without auto-closing tickets. |
| **Confluence** | `confluence:globalPage` (`read:confluence-content.summary`, `read:confluence-content.all`, `write:confluence-content`, `search:confluence`) | Powers **Nexus** (permission-checked organizational search), **Chronicle** (turning resolved tickets into reviewed Confluence guides), and **Executive Business Brief** drafts. |
| **Bitbucket** | `bitbucket:repoPullRequestCard` (`read:repository:bitbucket`, `read:pullrequest:bitbucket`) | Powers **PR & Deployments** — surfacing diff risk findings, CI/canary/production release gates, linked Jira incidents, and relevant ADRs directly on pull requests. |
| **Atlassian Rovo Agent** | `rovo:agent` (`campuspilot-rovo-agent`) + 3 custom actions (`analyze-pr-readiness`, `trace-teamwork-graph`, `draft-business-brief`) | Acts as the single unified AI assistant grounding cross-team questions in exact Jira keys, PR numbers, Confluence docs, and ADRs while enforcing human confirmation before any write or deploy action. |
| **Atlassian Teamwork Graph** | Cross-product graph engine (`forge/src/teamworkGraph.ts`) | Maps live dependency chains connecting People, Jira/JSM tickets, Bitbucket PRs, Deployments, Confluence docs, ADRs, and Sales/Legal SLAs with shortest-path tracing. |
| **Loom** | `read:loom-transcripts`, `write:loom-briefings` | Powers **Video Briefings** — indexing timestamped walkthroughs, handover recordings, and incident fix videos with searchable chapters linked to tickets and decisions. |
| **Atlassian Teams** | `read:team:atlassian` | Powers the cross-department directory, presence indicators, and **KnowLink** colleague expertise profiles. |
| **Compass** | `read:component:compass` | Maps service component ownership and incident dependencies across Engineering & DevOps channels. |
| **Statuspage** *(optional toggle)* | `read:statuspage-incidents` | Provides live service-status awareness during incident triage and production rollouts. |
| **Trello & Jira Product Discovery** *(optional toggle)* | `read:board:trello`, `read:jpd-idea` | Connects business team campaign boards and product idea context into the workspace. |

---

## 3. Detailed Summary of the Entire UI

### Visual Design System & Theme Architecture
- **Liquid Glass UI**: Translucent glassmorphic panels (`.liquid-glass-float`, `.liquid-glass-clear`) layered over dynamic animated ambient backdrops, giving depth while keeping typography crisp and legible.
- **Full Light & Dark Mode**: Synchronized light and dark palettes across the Login Page, workspace panels, charts, 3D scene lighting, and modals, with distinct contrast tuning so dark mode feels deep and refined without washing out glass edges.
- **Motion Language**: Spring physics (`motion/react`) for staggered workbench card reveals, tactile spring-scale checkboxes (`SpringChecklistItem`), hover lift-and-glow card transitions, and fluid tab/drawer animations.

### 1. Login Page (`LoginPage.tsx` & `LoginCharactersStage.tsx`)
- **Crystal-Clear Liquid Glass Card**: Framed over an animated golden-forge video backdrop with an accessible Light/Dark mode toggle.
- **Interactive 7-Bot 2D Animated Character Ring**: Seven flat 2D mascot bots (including the **Headphone Bunny Bot**, plus companion bots for Resolve, KnowLink, Continuum, Decisio, Nexus, and Hub) arranged in a ring around a central circular **CampusPilot** logo and brand badge.
  - Bots track pointer movement with their eyes, react when focusing on email/name fields, avert or cover their eyes when typing passwords, and animate playfully on submit hover.
- **Role-Track Selector**: Lets users sign in or join under three distinct workspace tracks — **Software Employee** (*Aarav Kulkarni*), **Business Team** (*Karan Malhotra*), or **Executive Manager** (*Emily Carter*) — via email/password (12+ char validation) or one-click SSO persona buttons (**Google**, **Apple**, and **Microsoft**).

### 2. Workspace Loading & Privacy Lock Overlays (`WorkspaceLoadingScreen.tsx`, `PrivacyLockOverlay.tsx`)
- Smooth branded transition screen when entering the workspace.
- One-click **Privacy Lock** (`WorkspaceLockLogoutControl`) that obscures the screen behind a frosted lock overlay until unlocked, plus instant sign-out with server-side session token revocation.

### 3. Three-Column Floating Workspace Shell (`App.tsx`)
When signed into an Employee or Manager deep-dive workspace, the UI is organized into three floating glass columns:

#### A. Left Navigation Sidebar (`LeftSidebar.tsx`)
- **Brand Home Button & 3D Toggle**: Click the CampusPilot mark to return home or click **3D** to launch the interactive Three.js Spatial Workspace.
- **Team Focus Switcher** *(Executive track)*: Filter the entire workspace by **All Teams**, **Software**, or **Business**, plus quick access to **Executive Business Brief** generation and **Return to Manager Hub**.
- **Search & Filter Bar**: Real-time filtering across **All**, **Modules**, and **Teams** with unread badge jump navigation.
- **Module & Department Channels** *(each paired with an animated 2D bot avatar via `AvatarIcon.tsx`)*:
  - *Core Modules*: **Campus Pilot Hub**, **Resolve**, **PR & Deployments**, **Teamwork Graph**, **KnowLink**, **Continuum**, **Decisio**, **Nexus**, **Video Briefings**.
  - *Department Channels*: **Engineering & DevOps**, **Sales & Revenue Ops**, **Legal & Compliance**, **HR & Onboarding**, **Marketing & Growth**, **Finance & Operations** (automatically scoped by RBAC).
- **Footer Controls**: Active user presence profile, Connected Atlassian Apps counter (opens Integrations modal), Quick Action (`+`), Theme toggle, Privacy Lock, Settings, and Sign Out.

#### B. Center Workspace (`CenterWorkspace.tsx` + Workbenches)
Combines an interactive **Module Workbench** at the top with a grounded **Rovo AI Conversation Stream** and **Composer** below:
- **Hub Workbench**: Overview of active cross-team alerts, linked tickets/docs/ADRs, and quick starter prompts.
- **Resolve Workbench (`ModuleWorkbenches.tsx`, `ForgeResolverPanel.tsx`, `JiraAnalystChart.tsx`)**:
  - Live Forge TF-IDF ticket analyzer comparing incoming Jira/JSM issues against historical tickets, strictly separating **Exact Duplicates** from **Similar Issues** with similarity scores.
  - **Interactive Jira Analyst Chart** with three switchable views: **Priority Breakdown**, **Assignee Workload**, and **Resolution Velocity** (SVG area/bar charts with smooth animations and unique `useId()` gradients).
  - **Spring-Animated Issue Checklists** (`SpringChecklistItem.tsx`) with tactile bounce, sparkle check feedback, and strikethrough micro-interactions.
  - **Human-in-the-Loop Action Guardrails**: Action buttons (link duplicate, draft Chronicle guide, request review) always require explicit confirmation.
- **PR & Deployments Workbench (`PrDeployWorkbench.tsx`)**:
  - Evaluates Bitbucket Pull Requests (e.g., `PR #284`, `PR #295`), showing diff stats, high/medium/low risk findings, CI test coverage, environment release gates (**Staging → 10% Canary → Production**), linked Jira incidents/ADRs, and interactive spring-animated PR verification checklists.
- **Teamwork Graph Workbench (`TeamworkGraphWorkbench.tsx`)**:
  - Interactive visual dependency graph connecting People, Tickets, PRs, Deployments, Docs, ADRs, and Business SLAs, with team filters (`All`, `Software`, `Business`, `Blockers`) and source-to-target **Shortest Path Tracing**.
- **KnowLink Workbench (`ModuleWorkbenches.tsx`)**:
  - Searches colleague expertise ranked from Jira resolution history + Confluence authorship, showing live availability and matched signals while explicitly preserving original ticket ownership.
- **Continuum Workbench (`ModuleWorkbenches.tsx`)**:
  - Structured project handover packages (background, completed work, blockers, linked docs/decisions, and interactive spring-animated handover checklists).
- **Decisio Workbench (`ModuleWorkbenches.tsx`)**:
  - Searchable Architecture & Business Decision Records (ADRs) showing Valid vs. Superseded status, rationale, approver, participants, and supporting Atlassian links.
- **Nexus & Chronicle Workbench (`ModuleWorkbenches.tsx`)**:
  - Permission-checked unified search across Confluence, Jira, Bitbucket, ADRs, and Loom transcripts, paired with **Chronicle** — a one-click draft generator turning resolved tickets into structured Confluence runbooks awaiting human review before publishing.
- **Video Briefings Workbench (`VideoBriefingPlayer.tsx`, `VideoRecorderModal.tsx`)**:
  - Chapter-indexed Loom & workspace video player with clickable transcript jump points linked to Jira/ADR codes, plus an in-browser **Video Briefing Recorder** using MediaRecorder to capture and index new walkthroughs.
- **AI Chat & Document Upload Composer**:
  - Supports grounded multi-turn chat, rich inline cards (issue analysis, expert matches, handover cards, decision records, video briefings, document extractions), and **Document Upload Analysis** for `.pdf`, `.docx`, `.xlsx`, and `.pptx` files up to 40 MB.

#### C. Right Context Panel (`RightContextPanel.tsx`)
Dynamic inspector adapting to the active thread/module:
- **Live Organizational Pulse & Task Urgency Ring**: Adaptive pulse indicator whose rhythm responds to open critical/high ticket urgency.
- **Expandable Jira Issue Metrics & Confluence Links Card**:
  - Collapsible card with an embedded **Priority & Assignee Filter + Sort Toolbar** (filter by Priority or Assignee; sort by Priority, Recency, or Key).
  - Embedded **Mini Jira Analyst Chart** showing live ticket distribution directly in the side rail.
  - Scrollable ticket list and quick-jump Confluence guide links.
- **Automation Routines & Connected Context**: Toggle scheduled/event-driven Atlassian routines, view linked ADRs, Business SLAs, and quick actions.
- **Floating Utility Drawers & Widgets**:
  - **Floating Rovo AI & Rovo Voice Drawer (`FloatingRovoDrawer.tsx`)**: Docked assistant offering instant text Q&A, Rovo Agent quick actions, and **Rovo Voice** dictation with spoken playback.
  - **Meeting Timer Widget (`MeetingTimerWidget.tsx`)**: Countdown focus timer with urgency thresholds, `+5m` extend/reset, AI-generated Rovo meeting agenda checklists (`/api/meeting-agenda`), and multi-format export (Markdown/text) or conversion of unchecked items into follow-up sticky notes.
  - **Sticky Notes Drawer (`StickyNotesDrawer.tsx`)**: Pinned/archived quick notes linked directly to specific Jira tickets or Decision ADRs, filterable by category (`blocker`, `decision`, `action`, `note`).

### 4. Interactive 3D Spatial Office Workspace (`Workspace3DScene.tsx`)
- Full-viewport **Three.js** WebGL spatial map of the organization with distinct department zones (Engineering, DevOps, Sales, Legal, HR, Marketing, Finance, Support).
- Animated 3D employee avatars whose motions (`typing`, `jump`, `recording`, `nod`, `float`, `sleeping`) dynamically reflect real-time presence (`Pushing Code`, `Recording Loom`, `In Meeting`, `Deep Work`, `Away`).
- **Department Activity Heatmap** and **Dynamic Workspace Lighting Controller** (`workspaceLighting.ts`) that adapts ambient temperature and shadow softness to the focused department and light/dark theme.

### 5. Executive Manager Workspace (`ManagerWorkspace.tsx`, `ManagerProjectInsights.tsx`, `ManagerTeamChatDrawer.tsx`)
- Dedicated command center for the **Executive Manager** track (*Emily Carter*):
  - **Cross-Org Project Portfolio**: Tracks project duration, on-track/at-risk/delayed status, budget/SLA health, and Rovo concern summaries across both Software and Business departments.
  - **Executive Business Brief Modal (`BusinessBriefModal.tsx`)**: Compiles a Confluence-ready cross-team executive brief covering Sales, Legal, HR, Marketing, Finance, and Engineering blockers for human approval.
  - **Manager Team Chat Drawer**: Direct executive coordination channel with department leads, plus one-click jump into any full workspace channel.

---

## 4. Features Included & Why Each Feature Exists

| Feature | Problem It Solves | Why It Is Included |
| --- | --- | --- |
| **Resolve (Issue Intelligence + TF-IDF Matching)** | Support and engineering teams waste hours re-investigating bugs that were already solved months ago. | Automatically compares new Jira/JSM tickets against historical resolutions, clearly distinguishing **exact repeats** from **similar issues** so teams reuse proven fixes faster. |
| **Jira Analyst Charts & Metrics Filter Toolbar** | Lists of open issues hide bottlenecks in workload distribution and high-priority backlogs. | Gives immediate visual clarity into ticket priority balance, per-assignee load, and resolution velocity with instant Priority/Assignee filtering and sorting. |
| **PR & Deployment Readiness Analyzer** | Pull requests break production when hidden Jira incidents, architectural rules (ADRs), or legal/canary gates are missed during code review. | Surfaces diff risks, CI coverage, Staging/Canary/Prod gates, and linked ADRs directly alongside Bitbucket PRs before anyone merges or deploys. |
| **Teamwork Graph & Path Tracer** | Software engineers rarely see how a PR blocks a Sales renewal or Legal SLA, and Business teams don't see why a deal is waiting on Engineering. | Visually maps end-to-end dependencies across People, Tickets, PRs, Deployments, Docs, and SLAs so cross-team blockers are spotted and resolved early. |
| **KnowLink (Expert Connect)** | New or cross-functional employees don't know who actually understands a legacy service or policy—or hesitate to ask because they fear reassigning work. | Ranks subject-matter experts from real Jira fixes and Confluence authorship while explicitly preserving ticket ownership to encourage frictionless collaboration. |
| **Continuum (Context Bridge Handovers)** | When teammates go on leave, rotate teams, or leave the company, critical project context vanishes across scattered chats. | Packages background, blockers, linked docs/ADRs, and interactive handover checklists into one structured transfer record. |
| **Decisio (Decision Memory / ADRs)** | Teams repeatedly re-debate settled architectural or business decisions because nobody remembers *why* a choice was made. | Preserves searchable, traceable decision records with rationale, approvers, supporting links, and Valid vs. Superseded history. |
| **Nexus (Unified Search) & Chronicle (Knowledge Capture)** | Documentation gets stale because writing Confluence pages after fixing an incident feels like extra work. | Nexus searches across all permitted Atlassian sources in one place, while Chronicle auto-drafts a structured Confluence runbook from resolved tickets for quick human sign-off. |
| **Loom Video Briefings & In-Browser Recorder** | Text alone is slow for explaining complex debugging steps, onboarding flows, or handovers. | Embeds searchable, chapter-timestamped video briefings directly linked to tickets/ADRs, and lets employees record new walkthroughs right inside the workspace. |
| **Rovo Document Upload Analyst** | Teams regularly receive external PDF reports, Word contracts, Excel budgets, and PowerPoint decks that sit outside Jira/Confluence. | Lets employees upload `.pdf`, `.docx`, `.xlsx`, or `.pptx` files (up to 40 MB) to extract readable insights and cross-reference referenced tickets/ADRs natively via Atlassian Rovo. |
| **Rovo Voice Dictation & Playback** | Typing complex questions mid-incident or during deep work slows people down. | Lets employees dictate prompts hands-free into Atlassian Rovo and listen to spoken responses across channels and the Floating Rovo Drawer. |
| **Meeting Timer + AI Agenda + Sticky Notes** | Incident calls and sync meetings run over time and leave action items forgotten afterward. | Combines a focus countdown timer, Rovo-generated agenda checklists tied to a ticket/ADR, and one-click conversion of unfinished agenda items into linked sticky notes. |
| **3D Spatial Office Workspace** | Distributed hybrid teams lose ambient awareness of who is active, heads-down, recording a walkthrough, or overloaded across departments. | Renders an interactive 3D spatial view of department activity, real-time teammate presence states, and workload heatmaps. |
| **Tactile Spring Checklists & Liquid Glass Motion** | Enterprise tools often feel rigid and fatiguing during repetitive triage and release verification workflows. | Smooth physics-based feedback makes verifying PR checks, issue checklists, and handover steps clear, responsive, and rewarding. |
| **Human-in-the-Loop Confirmation Guardrails** | Autonomous AI agents blindly closing tickets, merging PRs, or publishing policies create serious operational and compliance risk. | Every state-changing action (ticket updates, Confluence publishing, brief releases, deploy approvals) explicitly requires employee confirmation. |

---

## 5. Role-Based Access Control (RBAC) & Privacy Guardrails

CampusPilot AI enforces strict **client-side and server-side department isolation** (`src/engine/rbac.ts`, `forge/src/sessionAuth.ts`, `server.ts`):

| Workspace Track | Demo Persona | Permitted Departments | Access Scope |
| --- | --- | --- | --- |
| **Software Employee** (`software`) | Aarav Kulkarni | Engineering, DevOps, QA, Product, Customer Support | Full access to Resolve, PR & Deployments, Teamwork Graph (software lens), Engineering channels, ADRs, and technical runbooks. Blocked from confidential Sales, Legal, HR, and Finance records. |
| **Business Team** (`business`) | Karan Malhotra | Sales, Legal, HR, Marketing, Finance, Operations, Customer Support | Full access to Business channels, SLAs, KnowLink, Continuum, Decisio, Nexus, and Business Briefs. Blocked from Engineering source code, Bitbucket PRs, and engineering-only troubleshooting resolvers (`403 Forbidden` enforced server-side). |
| **Executive Manager** (`executive`) | Emily Carter | All 11 Departments | Full cross-organization visibility, Executive Manager Hub, Project Portfolio insights, All/Software/Business switcher, and Executive Business Brief publishing. |

- **Signed Bearer Sessions**: `/api/auth/session` issues HMAC-signed session tokens validated on every `/api/*` HTTP endpoint, with immediate revocation on `/api/auth/logout`.
- **AI Prompt Scoping**: All Atlassian Rovo query, document analysis, and agenda generation handlers enforce the verified user's `workspaceTrack` and `permittedDepartments` to prevent cross-track data leakage.

---

## 6. Backend API & Real-Time Architecture

| Endpoint | Method / Protocol | Description |
| --- | --- | --- |
| `/api/health` | `GET` | Health check endpoint (`{"ok":true}`). |
| `/api/auth/session` | `POST` | Authenticates user/persona and issues an HMAC-signed RBAC session token. |
| `/api/auth/logout` | `POST` | Revokes the active session token. |
| `/api/forge/issue-intelligence` | `POST` | Runs the Forge TF-IDF duplicate/similar issue analyzer (Software & Executive tracks). |
| `/api/forge/expert-connect` | `POST` | Runs the Forge KnowLink colleague expertise ranking resolver. |
| `/api/forge/pr-readiness` | `POST` | Runs the Forge Bitbucket PR diff risk & deployment gate analyzer (Software & Executive tracks). |
| `/api/forge/teamwork-graph` | `POST` | Queries the Forge Teamwork Graph and computes shortest dependency paths. |
| `/api/assistant` | `POST` | Runs grounded Atlassian Rovo synthesis (`runRovoAssistantQuery`) with structured JSON citations scoped to the active module and role. |
| `/api/analyze-document` | `POST` | Analyzes uploaded `.pdf`, `.docx`, `.xlsx`, `.pptx` files (up to 40 MB) via `runRovoDocumentAnalysis` and cross-references Jira/Confluence records. |
| `/api/meeting-agenda` | `POST` | Generates 3–5 actionable Rovo AI meeting checklist points tied to a Jira ticket or ADR. |

---

## 7. Project Directory Structure

```text
.
├── server.ts                       # Express backend, Auth, RBAC, Rovo & Forge API routes
├── index.html                      # SPA HTML shell & metadata
├── package.json                    # Scripts & dependencies
├── tsconfig.json                   # TypeScript configuration (Vite + Node types)
├── vite.config.ts                  # Vite 8 + React + Tailwind v4 configuration
├── forge/
│   ├── manifest.yml                # Atlassian Forge manifest (Jira, Confluence, Bitbucket, Rovo Agent)
│   └── src/
│       ├── index.ts                # Forge resolver handler entry
│       ├── issueIntelligence.ts    # TF-IDF cosine similarity duplicate/similar issue matcher
│       ├── expertConnect.ts        # Jira + Confluence authorship expertise ranker
│       ├── prDeploymentAnalyzer.ts # Bitbucket PR risk & release gate analyzer
│       ├── teamworkGraph.ts        # Cross-product graph builder & shortest-path tracer
│       ├── demoAtlassianAdapter.ts # Department-scoped Atlassian API adapter
│       ├── jiraConfluenceClient.ts # Typed Atlassian REST client interface
│       ├── sessionAuth.ts          # HMAC session issuance, verification & revocation
│       └── forgeBackend.test.ts    # Forge backend unit & integration tests
├── src/
│   ├── main.tsx                    # React entry point wrapped in AppErrorBoundary
│   ├── App.tsx                     # Root application shell, auth flow, RBAC & workspace state
│   ├── index.css                   # Tailwind v4 imports, Liquid Glass tokens & animations
│   ├── types/campuspilot.ts        # Shared TypeScript interfaces for all domain entities
│   ├── data/
│   │   ├── seedData.ts             # Seed threads, Jira/JSM issues, docs, ADRs, PRs, videos & integrations
│   │   └── spatialDirectory.ts     # 3D spatial office layout & department coordinates
│   ├── engine/                     # Pure domain logic + comprehensive unit tests (*.test.ts)
│   │   ├── rbac.ts                 # Track isolation & permission checks
│   │   ├── intelligence.ts         # Client-side knowledge & issue intelligence helpers
│   │   ├── expertConnect.ts        # Expertise scoring helpers
│   │   ├── hackathonWorkflows.ts   # Cross-team filtering & workflow helpers
│   │   ├── documentUpload.ts       # Document MIME resolution & size thresholds
│   │   ├── managerProjects.ts      # Executive portfolio metrics & delay calculations
│   │   ├── meetingTimer.ts         # Timer state machine, urgency & agenda exports
│   │   ├── stickyNotes.ts          # Linked sticky note filtering & lifecycle
│   │   ├── taskUrgency.ts          # Live workspace urgency pulse resolver
│   │   ├── spatialEntrance.ts      # 3D avatar spring entrance calculations
│   │   ├── workspaceLighting.ts    # Dynamic 3D scene lighting controller
│   │   └── authValidation.ts       # Login form & password policy validation
│   ├── hooks/                      # Custom React hooks (voice/audio & workspace state)
│   ├── audio/                      # PCM audio capture/playback helpers for Gemini Live
│   └── components/                 # 32 modular UI components (Login, Workbenches, 3D, Charts, Modals)
└── public/assets/aistudio/         # Brand mark, video backdrop, and local visual assets
```

---

## 8. Getting Started, Build & Tests

### Prerequisites
- **Node.js `22.x`** (supports running `server.ts` natively in production)
- **npm** (or **bun**)

### Environment Variables
Copy `.env.example` to `.env` and configure:
```bash
APP_URL="http://localhost:3000"
ATLASSIAN_SITE_URL=""
ATLASSIAN_EMAIL=""
ATLASSIAN_API_TOKEN=""
```
> Note: Atlassian Rovo Assistant and all Forge workflows (Resolve, KnowLink, PR Readiness, Teamwork Graph, 3D Workspace, Manager Hub, Timers, Sticky Notes) work immediately out of the box. Optionally set `ATLASSIAN_*` environment variables (or connect in 1 click inside **Connected Apps**) to link a live Atlassian Cloud site.

### Commands
```bash
# Install dependencies
npm install

# Run full-stack development server (Express + Vite middleware on port 3000)
npm run dev

# Type-check with TypeScript
npm run lint

# Build production frontend bundle (dist/)
npm run build

# Start production server (serves dist/ + all /api/* routes on port 3000)
NODE_ENV=production npm start

# Run all 70 automated unit & backend tests
find src forge -name "*.test.ts" | sort | xargs npx tsx --test
```
