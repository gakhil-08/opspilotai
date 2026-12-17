# Campus Pilot — Atlassian Forge Hackathon Readiness Plan

Upgrade **Campus Pilot** into a complete, hackathon-ready Atlassian Forge application serving both **Software Teams** and **Business Teams**, adding interactive Bitbucket PR review & deployment readiness, a live cross-team Teamwork Graph, Sales & Legal operations, unified Software/Business view switching, Executive Business Brief publishing to Confluence, and a deployable Forge + Rovo manifest.

## User Review & Critical Decisions

> [!IMPORTANT]
> **Scope Confirmed from Clarifications**: Per your answers, this plan delivers the **Atlassian Forge hackathon features first** and intentionally defers the earlier 6-module chat rename and global contrast refactor to a dedicated follow-up turn. Note that since you selected both adding Sales & Legal and keeping HR/Marketing/Finance/Support, we preserve all existing departments and extend them with Sales & Legal.

- **Atlassian Forge Platform Target (Recommended Default)**: Since the Forge scope question was skipped, we will upgrade the Forge manifest and runtime package to a complete, deployable Node.js 22 Forge app bundle declaring `rovo:agent`, `jira:issuePanel`, `jira:globalPage`, `confluence:globalPage`, `bitbucket:repoPullRequestCard`, and the required read/write scopes across Jira, Confluence, Bitbucket, and Rovo, while preserving seamless Express + demo fallback outside Atlassian Cloud.
- **Software Teams Additions**: Add the **Bitbucket PR Review & Deployment Readiness** workbench (PR diff risk checks, CI/CD & canary rollout gates, ADR/incident auto-linking, and suggested reviewers) and the **Interactive Teamwork Graph** (live cross-team dependency map spanning colleagues, Jira/JSM issues, Bitbucket PRs, Confluence docs, and ADRs).
- **Business Teams Additions**: Add **Sales & Revenue Ops** and **Legal & Compliance** team channels with SLA monitors and Confluence playbooks, a unified **All / Software Teams / Business Teams** workspace mode switcher, and **Executive Business Brief** export to Confluence.

---

## 1. Overview & Core Concept

- **What It Does**: Unifies organizational context across Atlassian Jira, Jira Service Management (JSM), Confluence, Bitbucket, Atlassian Teams, Loom, Teamwork Graph, and Rovo inside one glassmorphic workspace tailored for both Software Engineering and Business Operations.
- **Target Audience / Persona**:
  - *Software Teams (Engineering, DevOps, QA, Product)*: Reviewing Bitbucket PRs against production incidents and ADRs, checking canary deployment readiness, triaging duplicate tickets, and mapping cross-team technical ownership.
  - *Business Teams (Sales, Legal, HR, Marketing, Finance, Customer Support)*: Tracking deal desk & contract compliance SLAs, managing employee leave handovers, surfacing approved brand/finance policies, and publishing executive briefs to Confluence with human-in-the-loop review.
- **Key Value**: Directly satisfies Atlassian Forge hackathon judging criteria across **Apps for Software Teams** (smarter code reviews, deployment awareness, issue triage) and **Apps for Business Teams** (contextual decision-making across Sales, Legal, HR, Finance, Marketing, and Support), backed by a deployable Forge manifest and real backend resolver logic.

---

## 2. User Experience & Visual Design

- **Key User Flows**:
  1. **Software / Business Team Switcher Flow**: In the left navigation rail and Manager Workspace header, employees toggle between **All Teams**, **Software Teams**, and **Business Teams**. Selecting a focus dynamically filters sidebar channels, highlights relevant quick actions and Rovo prompts, and tunes the Teamwork Graph lens while preserving cross-team citations when clicked.
  2. **Bitbucket PR Review & Deployment Readiness Flow**: Opening the **PR & Deployments** module displays active pull requests (such as `PR #284` SAML cache eviction hook and `PR #291` PgBouncer pool tuning). Selecting a PR reveals automated code-review context (linked JSM/Jira incidents, valid/superseded ADRs, Confluence runbooks, suggested reviewers with ownership preserved), deployment pipeline & canary gate status (`Staging`, `Canary 10%`, `Production Gate`), and human-confirmed actions (Approve Checklist, Flag Deployment Hold, or Launch Meeting Timer for release go/no-go).
  3. **Interactive Teamwork Graph Flow**: Opening **Teamwork Graph** renders an interactive node-link topology connecting People, Tickets, Pull Requests, Deployments, Confluence Docs, and Decision Records. Users can filter by Software vs. Business vs. All nodes, search/click any node to inspect relationship paths and blockers in an adjacent detail pane, or ask Rovo AI to explain the shortest dependency chain between an incident, a business SLA, and an owner.
  4. **Sales & Legal Playbooks + Executive Business Brief Export Flow**: Opening **Sales & Revenue Ops** or **Legal & Compliance** surfaces live SLA timers (enterprise security questionnaire turnarounds, DPA/MSA legal reviews), Confluence playbooks, and decision precedents. From Business Teams or the Manager Workspace, clicking **Export Business Brief** opens a structured Confluence review modal pre-filled from live SLA, handover, and approval state, supporting both Confluence publish confirmation and `.md` download.

- **Visual Identity & Theme**:
  - *Aesthetic Direction*: Continuation of Campus Pilot's refined **Liquid Glass Enterprise SaaS** aesthetic (`liquid-glass-float` translucent cards over subtle ambient light/dark motion backdrops), maintaining single-elevation depth and generous whitespace.
  - *Color Palette & Mood*: Crisp cool-slate light mode (`#0F172A` ink, `#FFFFFF` translucent glass surfaces) and deep Obsidian Chrome dark mode (`#0B101C` canvas, `#F8FAFC` ink), paired with semantic status hues (`#16A34A` Ready/On SLA, `#D97706` Pending/At Risk, `#DC2626` Blocked/Overdue) always paired with explicit text labels or icons—never color alone.
  - *Typography & Hierarchy*: Preserves the project's `Outfit` display headers, `Plus Jakarta Sans` UI copy, and `JetBrains Mono` with `tabular-nums` on every SLA countdown, PR count, deployment pass rate, and Jira key. Clean unboxed typographic separators (`·`, `/`) for static metadata instead of cluttered pill capsules.
  - *Single-Line Controls & Density*: Segmented mode switchers (`All Teams | Software | Business`) and workbench tabs stay single-line (`whitespace-nowrap shrink-0`), with responsive grid splits (`items-stretch`) and complete empty, filtered, loading, and error states.

- **Interactive Feedback & Motion**:
  - Smooth GPU-composited (`transform`, `opacity`) view transitions across modules, PR cards, and Teamwork Graph node selection (`<= 200ms` tactile feedback), plus immediate error alerts and retry actions if an AI synthesis or Forge resolver request fails.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1: Unified Software / Business Switcher vs. Separate Apps**
  - *Chosen Approach*: Single unified workspace with a first-class **All / Software Teams / Business Teams** filter mode plus cross-team Teamwork Graph edges.
  - *Why*: Demonstrates both hackathon tracks cleanly in one cohesive demo while proving cross-functional Atlassian value (e.g., showing how a Bitbucket auth PR impacts Customer Support SLAs and Enterprise Sales onboarding).
  - *Alternatives Considered*: Building two disconnected portals, which would hide the cross-team context preservation story.

- **Decision 2: Interactive SVG Teamwork Graph + Existing 3D Space**
  - *Chosen Approach*: Build a dedicated 2D interactive SVG Teamwork Graph workbench alongside the existing Three.js 3D Spatial view.
  - *Why*: An interactive node-link graph lets judges and employees inspect exact edge labels (e.g., *"fixes incident"*, *"governed by ADR"*, *"requires Legal SLA"*) with crisp readable typography and keyboard/pointer selection, complementing the immersive 3D space.
  - *Alternatives Considered*: Putting all edge inspection solely inside Three.js, which reduces text scannability for complex dependency chains.

- **Decision 3: Deployable Atlassian Forge Package + Live Express Fallback**
  - *Chosen Approach*: Complete the Forge manifest (`rovo:agent`, Jira, Confluence, Bitbucket modules, Node.js 22 runtime, Vite build output mapping) and Forge resolver functions (including PR readiness, Teamwork Graph traversal, and Business Brief publishing) alongside Express API routes and AI synthesis powered by Gemini 4 Flash (`gemini-4-hydrogen`).
  - *Why*: Judges reviewing the repository see genuine Forge architecture and deployable configuration, while reviewers testing the live web preview experience zero broken endpoints.
  - *Alternatives Considered*: Leaving the Forge directory as a partial starter scaffold, which risks disqualification on platform verification.

- **Decision 4: Respecting "Hackathon Features Only First" Sequencing**
  - *Chosen Approach*: Keep current chat module titles and global stylesheet tokens stable during this milestone, focusing 100% of changes on Forge eligibility, Software Teams (PR/Deployment + Teamwork Graph), and Business Teams (Sales/Legal + Team Switcher + Executive Brief).
  - *Why*: Follows your explicit instruction to prioritize hackathon requirements first before applying cosmetic naming/contrast sweeps.

---

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

- **Architecture & Component Diagram**:

```
┌────────────────────────────────────────────────────────────────────────────┐
│                   Atlassian Forge Platform / Web Shell                     │
│  Forge Manifest (jira:issuePanel, jira:globalPage, confluence:globalPage,  │
│   bitbucket:repoPullRequestCard, rovo:agent)  <-->  React SPA Workspace    │
└───────────────────────────────┬────────────────────────────────────────────┘
                                │
        ┌───────────────────────┼───────────────────────┐
        ▼                       ▼                       ▼
┌───────────────┐     ┌──────────────────┐     ┌──────────────────┐
│ Team Switcher │     │ Software Teams   │     │ Business Teams   │
│  All | SW |   │     │ · PR Review &    │     │ · Sales & Legal  │
│   Business    │     │   Deploy Gate    │     │   Channels/SLAs  │
└───────┬───────┘     │ · Issue Triage   │     │ · HR/Mkt/Finance │
        │             │ · Teamwork Graph │     │ · Exec Brief     │
        │             └────────┬─────────┘     └────────┬─────────┘
        │                      │                        │
        └──────────────────────┼────────────────────────┘
                               ▼
┌────────────────────────────────────────────────────────────────────────────┐
│              Deterministic Intelligence & Forge Resolvers Layer            │
│  · Bitbucket PR Analyzer (incident/ADR/doc linking + deployment gates)     │
│  · Teamwork Graph Builder (typed nodes & edges + shortest path tracing)    │
│  · Sales & Legal SLA Evaluator + Executive Business Brief Generator        │
│  · Forge Resolvers + Express Proxy (/api/forge/*, /api/assistant)          │
└──────────────────────────────┬─────────────────────────────────────────────┘
                               │
                               ▼
┌────────────────────────────────────────────────────────────────────────────┐
│           Server-Side Gemini 4 Flash & Live Atlassian Adapters             │
│  · Rovo Agent synthesis & PR/Graph/Brief explanation (/api/assistant)      │
│  · Permission-scoped Jira, Confluence, Bitbucket & Rovo action handlers    │
└────────────────────────────────────────────────────────────────────────────┘
```

- **Data Model & State**:
  - **Bitbucket Pull Requests & Deployment Environments**: Pull request entities (`PR #284`, `PR #291`, `PR #295`) carrying branch metadata, diff risk items, linked Jira issue keys, linked ADR codes, CI check statuses, canary rollout percentages, environment gates (`Staging`, `Canary`, `Production`), suggested reviewers, and review checklist items.
  - **Teamwork Graph Entities**: Typed nodes (`person`, `issue`, `pr`, `deployment`, `doc`, `decision`, `deal-sla`) tagged with `software` or `business` team affinity, plus directed relationship edges (`resolves`, `implements`, `governed_by`, `blocks_deploy`, `requires_legal_sla`, `authored`) enabling subgraph filtering and dependency path discovery.
  - **Sales & Legal Domain Records**: Department channels (`Sales & Revenue Ops`, `Legal & Compliance`), enterprise deal/contract SLA tickets (`SAL-310`, `LEG-118`), compliance playbooks (`SAL-KB-09`, `LEG-DPA-04`), and Legal/Revenue Ops expert profiles (`Vikram Rao`, `Meera Kulkarni` / distinct team leads) integrated into permission scopes and Rovo grounding.
  - **Workspace Team Focus State**: App-level `teamMode` (`'all' | 'software' | 'business'`) synchronized across the sidebar filter, module views, Teamwork Graph default lens, and Manager Workspace summary KPIs.

- **Interactive Component & State Mapping**:
  - *Team Focus Segmented Control*: Updates `teamMode`, filters department/module threads cleanly, and provides a one-click reset to **All Teams** if empty.
  - *Bitbucket PR Review & Deployment Readiness Workbench*: Switching PR tabs updates risk findings, linked ADRs/issues, CI/CD checks, and deployment gate checklists; toggling review checklist items or triggering **Confirm Deployment Gate** / **Draft Release Note** updates React state and appends human-confirmed audit logs to the active channel.
  - *Interactive Teamwork Graph Workbench*: Filter toggles (`All`, `Software`, `Business`, `Blockers Only`), search box, clickable SVG nodes/edges that populate the right-hand node inspector panel, plus an **Explain Path with Rovo** action calling the grounded `/api/assistant` endpoint.
  - *Business Brief Export Modal*: Pre-populates an executive summary across Sales, Legal, HR, Marketing, Finance, and Support (SLA health, open blockers, approvals, next actions), supports inline editing, publishes as a new Confluence document in workspace state upon explicit confirmation, and exports a `.md` brief.

- **Key Sequences & Integrations**:
  - **Forge Backend & Manifest**: Upgrade the Forge manifest to wire `jira:issuePanel`, `jira:globalPage`, `confluence:globalPage`, `bitbucket:repoPullRequestCard`, `rovo:agent`, and Rovo actions backed by the Forge resolver bundle and a dedicated `forge/package.json` using Node.js 22 runtime. Expose matching local Express `/api/forge/pr-readiness` and `/api/forge/teamwork-graph` endpoints plus Forge resolver definitions so both web preview and Forge deployments share identical deterministic logic.
  - **Server-Side Gemini Grounding**: Feed active PR readiness, Teamwork Graph connections, and Sales/Legal SLA records into the server-side `gemini-4-hydrogen` context builder so Rovo AI answers questions across Software and Business operations with accurate citations.
